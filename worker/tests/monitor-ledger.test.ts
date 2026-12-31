import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { bangkokDate } from "../src/monitor/kv";
import { callLedger, usdCharge, usdLimit } from "../src/monitor/ledger";
import type { KvStore, WorkerEnv } from "../src/types";
import { mockLedger } from "./monitor-ledger-fixture";

const BEFORE = new Date("2026-12-22T16:59:59.999Z");
const AFTER = new Date("2026-12-22T17:00:00.000Z");

function setup(overrides: WorkerEnv = {}) {
  const data = new Map<string, string>();
  const kv: KvStore = {
    get: async (key) => data.get(key) ?? null,
    put: async (key, value) => { data.set(key, value); },
    delete: async (key) => { data.delete(key); },
    list: async () => ({ keys: [], list_complete: true }),
  };
  const db = new DatabaseSync(":memory:");
  const env: WorkerEnv = { MONITOR_KV: kv, ...overrides };
  env.MONITOR_LEDGER = mockLedger(env, db);
  const reserve = (id: string, estimates: [number, number] = [0, 0], now = BEFORE) =>
    callLedger(env, { action: "reserve", id, date: bangkokDate(now), estimates });
  const settle = (id: string, cost: number) =>
    callLedger(env, { action: "settle", id, date: bangkokDate(BEFORE), step: 0, cost });
  const add = (name: string, now = BEFORE, ip = "203.0.113.42") =>
    callLedger(env, { action: "add", identity: { name, rxcui: null }, frequency: "daily", weekday: null, now: +now, ip });
  return { env, db, reserve, settle, add };
}

describe("SQLite Monitor ledger", () => {
  it("admits exactly one of 24 concurrent reservations for the final run", async () => {
    const { reserve } = setup({ MONITOR_MAX_LLM_CALLS_PER_DAY: "4" });
    expect(await reserve("occupied")).toBe("reserved");
    const results = await Promise.all(Array.from({ length: 24 }, (_, i) => reserve(`watch-${i}`)));
    expect(results.filter((result) => result === "reserved")).toHaveLength(1);
    expect(results.filter((result) => result === "llm_call_cap_reached")).toHaveLength(23);
  });

  it("admits exactly one concurrent add for the final active place", async () => {
    const { add } = setup({ MONITOR_MAX_ACTIVE: "2", MONITOR_ADD_PER_IP_PER_DAY: "50" });
    expect((await add("initial")).ok).toBe(true);
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => add(`drug-${i}`)));
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok && result.errorCode === "WATCHLIST_FULL")).toHaveLength(19);
  });

  it("retains an unsettled reservation through a restart and Bangkok midnight", async () => {
    const { env, db, reserve } = setup({ MONITOR_MAX_USD_TOTAL: "0.10", MONITOR_MAX_LLM_CALLS_PER_DAY: "2" });
    expect(await reserve("crashed", [usdLimit("0.10"), 0])).toBe("reserved");
    env.MONITOR_LEDGER = mockLedger(env, db);
    expect(await reserve("crashed")).toBe("run_already_attempted");
    expect(await reserve("another")).toBe("llm_call_cap_reached");
    expect(await reserve("paid", [1, 0], AFTER)).toBe("usd_cap_reached");
    expect(await reserve("crashed", [0, 0], AFTER)).toBe("reserved");
  });

  it("settles once and admits exactly the remainder of the lifetime budget", async () => {
    const { reserve, settle } = setup({ MONITOR_MAX_USD_TOTAL: "0.30" });
    expect(await reserve("a", [usdLimit("0.30"), 0])).toBe("reserved");
    expect(await reserve("b", [1, 0])).toBe("usd_cap_reached");
    expect(await settle("a", usdCharge(0.1))).toBe("settled");
    expect(await settle("a", 0)).toBe("settled");
    expect(await reserve("b", [usdLimit("0.20"), 0], AFTER)).toBe("reserved");
    expect(await reserve("over", [1, 0], AFTER)).toBe("usd_cap_reached");
  });

  it("defaults to zero USD and rounds charges up without rounding up the cap", async () => {
    const { reserve } = setup();
    expect(await reserve("paid", [1, 0])).toBe("usd_cap_reached");
    expect(await reserve("free")).toBe("reserved");
    expect(usdLimit("0.1000000009")).toBe(100_000_000);
    expect(usdCharge(0.1000000009)).toBe(100_000_001);
    expect(usdCharge(0.00000000001)).toBe(1);
  });

  it("charges a price-bound breach and stops subsequent paid admissions", async () => {
    const { reserve, settle } = setup({ MONITOR_MAX_USD_TOTAL: "1" });
    expect(await reserve("a", [1, 0])).toBe("reserved");
    expect(await settle("a", 2)).toBe("over_estimate");
    expect(await settle("a", 0)).toBe("over_estimate");
    expect(await reserve("paid", [1, 0])).toBe("usd_cap_reached");
    expect(await reserve("free")).toBe("reserved");
  });

  it("rotates the stored IP digest at Bangkok midnight", async () => {
    const { add, db } = setup({ MONITOR_ADD_PER_IP_PER_DAY: "1" });
    const results = await Promise.all([add("first"), add("second")]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toMatchObject({ errorCode: "ADD_LIMIT_REACHED", retryAfterSeconds: 1 });
    expect((await add("third", AFTER)).ok).toBe(true);
    const rows = db.prepare("SELECT date, digest FROM adds ORDER BY date").all();
    expect(rows.map((row) => row.date)).toEqual(["2026-12-22", "2026-12-23"]);
    expect(rows[0].digest).not.toBe(rows[1].digest);
    expect(JSON.stringify(rows)).not.toContain("203.0.113.42");
  });
});
