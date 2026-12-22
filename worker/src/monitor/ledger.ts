import type { WorkerEnv } from "../types";
import { DAY_MS, KEY, addDaysIso, bangkokDate, bangkokRunTime, kvPutJson, readLimits } from "./kv";
import type { Frequency, WatchItem } from "./model";
import { allWatchItems, getWatchItem, sameIngredient, slugifyIngredient, type AddWatchOutput, type IngredientIdentity, type StoreResult } from "./store";

export interface LedgerBinding {
  idFromName(name: string): object;
  get(id: object): { fetch(request: Request): Promise<Response> };
}

type Add = { action: "add"; identity: IngredientIdentity; frequency: Frequency; weekday: number | null; now: number; ip: string };
type Reserve = { action: "reserve"; date: string; id: string; estimates: [number, number] };
type Settle = { action: "settle"; date: string; id: string; step: 0 | 1; cost: number };
type Command = Add | Reserve | Settle;
export type Reservation = "reserved" | "run_already_attempted" | "llm_call_cap_reached" | "usd_cap_reached";
export type Settlement = "settled" | "over_estimate";

export function callLedger(env: WorkerEnv, command: Add): Promise<StoreResult<AddWatchOutput>>;
export function callLedger(env: WorkerEnv, command: Reserve): Promise<Reservation>;
export function callLedger(env: WorkerEnv, command: Settle): Promise<Settlement>;
export async function callLedger(env: WorkerEnv, command: Command): Promise<unknown> {
  const binding = env.MONITOR_LEDGER;
  if (!binding) throw new Error("Monitor ledger unavailable");
  const stub = binding.get(binding.idFromName("monitor"));
  const response = await stub.fetch(new Request("https://monitor-ledger.internal/", {
    method: "POST",
    body: JSON.stringify(command),
  }));
  if (!response.ok) throw new Error("Monitor ledger unavailable");
  return response.json();
}

// Integer nanodollars. Round charges up and the configured cap down.
export function usdLimit(value: string | undefined): number {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(value?.trim() ?? "");
  if (!match) return 0;
  const nanos = Number(match[1]) * 1_000_000_000 + Number((match[2] ?? "").padEnd(9, "0").slice(0, 9));
  return Number.isSafeInteger(nanos) ? nanos : 0;
}

export function usdCharge(value: number): number {
  // Parse the decimal representation so exact nanodollar values are preserved.
  const decimal = String(value);
  const floor = usdLimit(decimal);
  if (decimal.includes("e")) return Math.ceil(value * 1_000_000_000);
  return floor + (/\.\d{9}\d*[1-9]/.test(decimal) ? 1 : 0);
}

type SqlValue = string | number | null;
export interface LedgerState {
  storage: {
    sql: { exec<T extends Record<string, SqlValue>>(query: string, ...bindings: SqlValue[]): Iterable<T> };
    transactionSync<T>(callback: () => T): T;
  };
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
}
type WatchSlot = Pick<WatchItem, "id" | "ingredient" | "rxcui" | "createdAt" | "expiresAt">;

/** One SQLite-backed object, reached only through the private Worker binding. */
export class MonitorLedger {
  constructor(private readonly state: LedgerState, private readonly env: WorkerEnv) {
    this.sql("CREATE TABLE IF NOT EXISTS ledger (key TEXT PRIMARY KEY, value INTEGER NOT NULL)");
    this.sql("CREATE TABLE IF NOT EXISTS reservations (date TEXT, id TEXT, step INTEGER, estimate INTEGER, actual INTEGER, PRIMARY KEY(date, id, step))");
    this.sql("CREATE TABLE IF NOT EXISTS watches (id TEXT PRIMARY KEY, ingredient TEXT, rxcui TEXT, createdAt TEXT, expiresAt TEXT)");
    this.sql("CREATE TABLE IF NOT EXISTS salts (date TEXT PRIMARY KEY, salt TEXT)");
    this.sql("CREATE TABLE IF NOT EXISTS adds (date TEXT, digest TEXT, count INTEGER, PRIMARY KEY(date, digest))");
  }

  private sql<T extends Record<string, SqlValue>>(query: string, ...params: SqlValue[]): T[] {
    return [...this.state.storage.sql.exec<T>(query, ...params)];
  }

  private read(key: string): number {
    return this.sql<{ value: number }>("SELECT value FROM ledger WHERE key = ?", key)[0]?.value ?? 0;
  }

  private write(key: string, value: number): void {
    this.sql("INSERT OR REPLACE INTO ledger VALUES (?, ?)", key, value);
  }

  private reserve({ date, id, estimates }: Reserve): Reservation {
    return this.state.storage.transactionSync(() => {
      if (estimates.length !== 2 || estimates.some((estimate) => !Number.isSafeInteger(estimate) || estimate < 0)) {
        throw new Error("Invalid reservation");
      }
      if (this.sql("SELECT 1 FROM reservations WHERE date = ? AND id = ? LIMIT 1", date, id).length) {
        return "run_already_attempted";
      }
      const calls = this.sql<{ count: number }>("SELECT COUNT(*) AS count FROM reservations WHERE date = ?", date)[0].count;
      if (calls + estimates.length > readLimits(this.env).maxLlmCallsPerDay) return "llm_call_cap_reached";
      const estimate = estimates[0] + estimates[1];
      const spent = this.read("spend");
      if (estimate > 0 && (this.read("overestimate") || estimate > usdLimit(this.env.MONITOR_MAX_USD_TOTAL) - spent)) {
        return "usd_cap_reached";
      }
      for (const [step, amount] of estimates.entries()) {
        this.sql("INSERT INTO reservations VALUES (?, ?, ?, ?, NULL)", date, id, step, amount);
      }
      this.write("spend", spent + estimate);
      return "reserved";
    });
  }

  private settle({ date, id, step, cost }: Settle): Settlement {
    return this.state.storage.transactionSync(() => {
      if (!Number.isSafeInteger(cost) || cost < 0) throw new Error("Invalid settlement");
      const row = this.sql<{ estimate: number; actual: number | null }>(
        "SELECT estimate, actual FROM reservations WHERE date = ? AND id = ? AND step = ?", date, id, step,
      )[0];
      if (!row) throw new Error("Missing reservation");
      if (row.actual === null) {
        this.sql("UPDATE reservations SET actual = ? WHERE date = ? AND id = ? AND step = ?", cost, date, id, step);
        this.write("spend", this.read("spend") - row.estimate + cost);
        if (cost > row.estimate) this.write("overestimate", 1);
      }
      return this.read("overestimate") ? "over_estimate" : "settled";
    });
  }

  private saveSlot(item: WatchSlot): void {
    this.sql("INSERT OR REPLACE INTO watches VALUES (?, ?, ?, ?, ?)",
      item.id, item.ingredient, item.rxcui, item.createdAt, item.expiresAt);
  }

  private async add(input: Add): Promise<StoreResult<AddWatchOutput>> {
    const kv = this.env.MONITOR_KV;
    if (!kv) throw new Error("Monitor storage unavailable");
    const now = new Date(input.now);
    const date = bangkokDate(now);
    const limits = readLimits(this.env);
    if (!this.read("seeded")) {
      const legacy = await allWatchItems(kv);
      this.state.storage.transactionSync(() => {
        for (const item of legacy) this.saveSlot(item);
        this.write("seeded", 1);
      });
    }
    const salt = this.sql<{ salt: string }>("SELECT salt FROM salts WHERE date = ?", date)[0]?.salt ?? crypto.randomUUID();
    this.sql("INSERT OR IGNORE INTO salts VALUES (?, ?)", date, salt);
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${date}:${input.ip}`));
    const digest = Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const addedToday = this.sql<{ count: number }>("SELECT count FROM adds WHERE date = ? AND digest = ?", date, digest)[0]?.count ?? 0;
    const nowIso = now.toISOString();
    const active = this.sql<WatchSlot>("SELECT * FROM watches WHERE expiresAt > ? ORDER BY createdAt, id", nowIso);
    const duplicate = active.find((slot) => sameIngredient(slot, input.identity));
    if (!duplicate && active.length >= limits.maxActive) {
      return { ok: false, status: 429, errorCode: "WATCHLIST_FULL", message: `Watchlist limit reached (${limits.maxActive} active items)` };
    }
    if (!duplicate && addedToday >= limits.addPerIpPerDay) {
      return {
        ok: false, status: 429, errorCode: "ADD_LIMIT_REACHED",
        message: `Daily add limit reached (${limits.addPerIpPerDay} per IP per day)`,
        retryAfterSeconds: Math.ceil((bangkokRunTime(now) + DAY_MS - 6 * 60 * 60 * 1000 - input.now) / 1000),
      };
    }
    const expiresAt = addDaysIso(nowIso, limits.ttlDays);
    const base = slugifyIngredient(input.identity.name, input.identity.rxcui);
    const taken = (id: string) => this.sql("SELECT 1 FROM watches WHERE id = ?", id).length > 0;
    let id = duplicate?.id ?? base;
    while (!duplicate && taken(id)) id = `${base}-${crypto.randomUUID().slice(0, 8)}`;
    const prior = duplicate ? await getWatchItem(kv, duplicate.id) : null;
    const item: WatchItem = {
      id, ingredient: duplicate?.ingredient ?? input.identity.name, rxcui: duplicate?.rxcui ?? input.identity.rxcui,
      createdAt: duplicate?.createdAt ?? nowIso,
      expiresAt: duplicate && duplicate.expiresAt > expiresAt ? duplicate.expiresAt : expiresAt,
      frequency: input.frequency, weekday: input.weekday,
      lastRunAt: prior?.lastRunAt ?? null, lastReportDate: prior?.lastReportDate ?? null,
    };
    const count = addedToday + (duplicate ? 0 : 1);
    this.state.storage.transactionSync(() => {
      this.saveSlot(item);
      if (!duplicate) this.sql("INSERT OR REPLACE INTO adds VALUES (?, ?, ?)", date, digest, count);
    });
    // A failed projection leaves capacity and the add charged. Re-adding
    // repairs the KV record under the same ID without allocating another slot.
    await kvPutJson(kv, KEY.watch(id), item);
    return { ok: true, data: { item, existing: !!duplicate, limits: {
      maxActive: limits.maxActive, addPerIpPerDay: limits.addPerIpPerDay, ttlDays: limits.ttlDays,
      activeCount: active.length + (duplicate ? 0 : 1), addedToday: count,
    } } };
  }

  async fetch(request: Request): Promise<Response> {
    return this.state.blockConcurrencyWhile(async () => {
      const command = await request.json() as Command;
      if (command.action === "reserve") return Response.json(this.reserve(command));
      if (command.action === "settle") return Response.json(this.settle(command));
      if (command.action === "add") return Response.json(await this.add(command));
      return new Response(null, { status: 400 });
    });
  }
}
