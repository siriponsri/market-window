// Watchlist storage, limits, report index and due selection for the monitor.

import { resolveIngredient } from "../../../app/src/lib/live/rxnav";
import type { KvStore, WorkerEnv } from "../types";
import {
  KEY,
  addDaysIso,
  bangkokCalendar,
  bangkokDate,
  bangkokRunTime,
  DAY_MS,
  kvGetJson,
  kvListKeys,
  kvPutJson,
  readLimits,
} from "./kv";
import type { Frequency, MonitorReport, WatchItem } from "./model";

export type StoreResult<T> =
  | { ok: true; data: T; status?: number }
  | { ok: false; status: number; errorCode: string; message: string; retryAfterSeconds?: number };

export function slugifyIngredient(name: string, rxcui: string | null): string {
  const slug = name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  if (slug) return slug;
  return `rx-${(rxcui ?? "unknown").replace(/[^a-z0-9]/gi, "")}`;
}

export function normaliseFrequency(value: unknown): Frequency | null {
  if (typeof value !== "string") return null;
  const lower = value.trim().toLowerCase();
  return lower === "daily" || lower === "weekly" ? lower : null;
}

export function normaliseWeekday(value: unknown): number | null | "invalid" {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "number" && typeof value !== "string") return "invalid";
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 6) return "invalid";
  return n;
}

export interface IngredientIdentity {
  name: string;
  rxcui: string | null;
}

export async function normaliseIngredient(raw: unknown): Promise<{ ok: true; identity: IngredientIdentity } | { ok: false; message: string }> {
  if (typeof raw !== "string") return { ok: false, message: "Ingredient is required" };
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 80) {
    return { ok: false, message: "Ingredient must be 2 to 80 characters" };
  }
  const envelope = await resolveIngredient(trimmed);
  const ingredient = envelope.data?.ingredient ?? null;
  if (envelope.error && !ingredient) {
    return { ok: false, message: "Could not resolve the ingredient" };
  }
  if (!ingredient || !ingredient.name.trim()) return { ok: false, message: "Ingredient not found" };
  return { ok: true, identity: { name: ingredient.name.trim(), rxcui: ingredient.rxcui?.trim() || null } };
}

export function isExpired(item: WatchItem, now: Date): boolean {
  const expires = Date.parse(item.expiresAt);
  return !Number.isFinite(expires) || expires <= now.getTime();
}

export function isActive(item: WatchItem, now: Date): boolean {
  return !isExpired(item, now);
}

async function allWatchItems(kv: KvStore): Promise<WatchItem[]> {
  const keys = await kvListKeys(kv, "monitor:watch:");
  const items: WatchItem[] = [];
  for (const key of keys) {
    const item = await kvGetJson<WatchItem>(kv, key);
    if (item && typeof item.id === "string" && typeof item.ingredient === "string") items.push(item);
  }
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

export async function listWatchItems(kv: KvStore, now: Date): Promise<WatchItem[]> {
  const items = await allWatchItems(kv);
  return items.filter((item) => isActive(item, now));
}

export function sameIngredient(item: WatchItem, identity: IngredientIdentity): boolean {
  if (identity.rxcui && item.rxcui && identity.rxcui === item.rxcui) return true;
  return item.ingredient.trim().toLowerCase() === identity.name.trim().toLowerCase();
}

export interface AddWatchInput {
  ingredient: unknown;
  frequency: unknown;
  weekday: unknown;
  ip: string;
  now: Date;
}

export interface AddWatchOutput {
  item: WatchItem;
  existing: boolean;
  limits: { maxActive: number; addPerIpPerDay: number; ttlDays: number; activeCount: number; addedToday: number };
}

export async function addWatchItem(env: WorkerEnv, kv: KvStore, input: AddWatchInput): Promise<StoreResult<AddWatchOutput>> {
  const frequency = normaliseFrequency(input.frequency);
  if (!frequency) {
    return { ok: false, status: 400, errorCode: "INVALID_FREQUENCY", message: "frequency must be daily or weekly" };
  }
  const weekday = normaliseWeekday(input.weekday);
  if (weekday === "invalid") {
    return { ok: false, status: 400, errorCode: "INVALID_WEEKDAY", message: "weekday must be an integer from 0 (Sunday) to 6 (Saturday)" };
  }
  if (frequency === "weekly" && weekday === null) {
    return { ok: false, status: 400, errorCode: "INVALID_WEEKDAY", message: "weekly items need weekday 0 to 6" };
  }
  const resolved = await normaliseIngredient(input.ingredient);
  if (!resolved.ok) {
    return { ok: false, status: 400, errorCode: "INVALID_INGREDIENT", message: resolved.message };
  }
  const identity = resolved.identity;
  const limits = readLimits(env);
  const now = input.now;
  const nowIso = now.toISOString();
  const expiresAt = addDaysIso(nowIso, limits.ttlDays);
  const all = await allWatchItems(kv);
  const active = all.filter((item) => isActive(item, now));
  const today = bangkokDate(now);
  const counterKey = KEY.addCounter(input.ip || "local", today);

  const duplicate = active.find((item) => sameIngredient(item, identity));
  if (duplicate) {
    // Duplicate returns the existing watch and refreshes its expiry.
    const refreshed: WatchItem = {
      ...duplicate,
      frequency,
      weekday: frequency === "weekly" ? (weekday as number) : null,
      expiresAt: expiresAt > duplicate.expiresAt ? expiresAt : duplicate.expiresAt,
    };
    await kvPutJson(kv, KEY.watch(duplicate.id), refreshed);
    const addedToday = (await kvGetJson<number>(kv, counterKey)) ?? 0;
    return {
      ok: true,
      data: {
        item: refreshed,
        existing: true,
        limits: {
          maxActive: limits.maxActive,
          addPerIpPerDay: limits.addPerIpPerDay,
          ttlDays: limits.ttlDays,
          activeCount: active.length,
          addedToday,
        },
      },
    };
  }

  if (active.length >= limits.maxActive) {
    return {
      ok: false,
      status: 429,
      errorCode: "WATCHLIST_FULL",
      message: `Watchlist limit reached (${limits.maxActive} active items)`,
    };
  }
  const addedToday = (await kvGetJson<number>(kv, counterKey)) ?? 0;
  if (addedToday >= limits.addPerIpPerDay) {
    return {
      ok: false,
      status: 429,
      errorCode: "ADD_LIMIT_REACHED",
      message: `Daily add limit reached (${limits.addPerIpPerDay} per IP per day)`,
      retryAfterSeconds: Math.ceil((bangkokRunTime(now) + DAY_MS - 6 * 60 * 60 * 1000 - now.getTime()) / 1000),
    };
  }

  const baseId = slugifyIngredient(identity.name, identity.rxcui);
  let id = baseId;
  const usedIds = new Set(all.map((item) => item.id));
  if (usedIds.has(id)) id = `${baseId}-${(identity.rxcui ?? "x").toLowerCase()}`;
  if (usedIds.has(id)) id = `${baseId}-${now.getTime().toString(36)}`;

  const item: WatchItem = {
    id,
    ingredient: identity.name,
    rxcui: identity.rxcui,
    frequency,
    weekday: frequency === "weekly" ? (weekday as number) : null,
    createdAt: nowIso,
    expiresAt,
    lastRunAt: null,
    lastReportDate: null,
  };
  await kvPutJson(kv, KEY.watch(id), item);
  const nextCount = addedToday + 1;
  await kvPutJson(kv, counterKey, nextCount, 2 * 24 * 60 * 60);
  return {
    ok: true,
    data: {
      item,
      existing: false,
      limits: {
        maxActive: limits.maxActive,
        addPerIpPerDay: limits.addPerIpPerDay,
        ttlDays: limits.ttlDays,
        activeCount: active.length + 1,
        addedToday: nextCount,
      },
    },
  };
}

export async function getWatchItem(kv: KvStore, id: string): Promise<WatchItem | null> {
  const item = await kvGetJson<WatchItem>(kv, KEY.watch(id));
  return item && typeof item.id === "string" ? item : null;
}

export async function saveWatchItem(kv: KvStore, item: WatchItem): Promise<void> {
  await kvPutJson(kv, KEY.watch(item.id), item);
}

/** Next scheduled run strictly after now, at 06:00 Bangkok time. */
export function nextRunAt(item: Pick<WatchItem, "frequency" | "weekday">, now: Date): string {
  const today = bangkokRunTime(now);
  if (item.frequency === "daily") {
    return new Date(today > now.getTime() ? today : today + DAY_MS).toISOString();
  }
  const weekday = bangkokCalendar(now).getUTCDay();
  const days = ((item.weekday ?? 1) - weekday + 7) % 7;
  const run = today + days * DAY_MS;
  return new Date(run > now.getTime() ? run : run + 7 * DAY_MS).toISOString();
}

/** Select eligible items for the 06:00 Bangkok slot. */
export function selectDueItems(items: WatchItem[], now: Date): WatchItem[] {
  if (now.getTime() !== bangkokRunTime(now)) return [];
  const today = bangkokDate(now);
  const weekday = bangkokCalendar(now).getUTCDay();
  return items.filter((item) =>
    isActive(item, now) &&
    Date.parse(item.createdAt) <= now.getTime() &&
    item.lastReportDate !== today &&
    (item.frequency === "daily" || item.weekday === weekday)
  );
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export const REPORT_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,80}$/;
export const REPORT_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export async function saveReport(kv: KvStore, report: MonitorReport): Promise<void> {
  await kvPutJson(kv, KEY.report(report.id, report.date), report, 180 * 24 * 60 * 60);
}

export async function getReport(kv: KvStore, id: string, date: string): Promise<MonitorReport | null> {
  return kvGetJson<MonitorReport>(kv, KEY.report(id, date));
}

export interface ReportHistoryEntry {
  date: string;
  generatedAt: string;
  callCount: number;
  droppedCount: number;
  skipped: boolean;
  providers: MonitorReport["providers"];
}

export async function listReports(kv: KvStore, id: string): Promise<ReportHistoryEntry[]> {
  const keys = await kvListKeys(kv, `monitor:report:${id}:`);
  const dates = keys
    .map((key) => key.slice(`monitor:report:${id}:`.length))
    .filter((date) => REPORT_DATE_PATTERN.test(date))
    .sort((a, b) => b.localeCompare(a));
  const history: ReportHistoryEntry[] = [];
  for (const date of dates) {
    const report = await getReport(kv, id, date);
    if (!report) continue;
    history.push({
      date: report.date,
      generatedAt: report.generatedAt,
      callCount: report.callCount,
      droppedCount: report.droppedCount,
      skipped: report.skipped,
      providers: report.providers,
    });
  }
  return history;
}
