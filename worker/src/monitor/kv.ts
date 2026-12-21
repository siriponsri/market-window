// Small KV helpers and limit/date utilities for the monitor.

import type { KvStore, WorkerEnv } from "../types";
import type { WatchLimits } from "./model";

export const KEY = {
  watch: (id: string) => `monitor:watch:${id}`,
  snapshot: (id: string) => `monitor:snapshot:${id}`,
  report: (id: string, date: string) => `monitor:report:${id}:${date}`,
  addCounter: (ip: string, date: string) => `monitor:add:${ip}:${date}`,
  llmReservation: (date: string, id: string) => `monitor:llm-reservation:${date}:${id}`,
};

export function intVar(value: string | undefined, fallback: number, min = 1, max = 10_000): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return Math.min(max, Math.floor(parsed));
}

export function readLimits(env: WorkerEnv): WatchLimits {
  return {
    maxActive: intVar(env.MONITOR_MAX_ACTIVE, 10),
    addPerIpPerDay: intVar(env.MONITOR_ADD_PER_IP_PER_DAY, 2),
    maxLlmCallsPerDay: intVar(env.MONITOR_MAX_LLM_CALLS_PER_DAY?.trim() || "60", 60, 0),
    ttlDays: intVar(env.MONITOR_TTL_DAYS, 30),
  };
}

// Bangkok is UTC+07:00 year-round for the monitor's operating dates.
const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

export function bangkokCalendar(now: Date): Date {
  return new Date(now.getTime() + BANGKOK_OFFSET_MS);
}

export function bangkokDate(now: Date): string {
  return bangkokCalendar(now).toISOString().slice(0, 10);
}

export function bangkokRunTime(now: Date): number {
  return Date.parse(`${bangkokDate(now)}T06:00:00+07:00`);
}

export const DAY_MS = 24 * 60 * 60 * 1000;

export function addDaysIso(iso: string, days: number): string {
  return new Date(Date.parse(iso) + days * DAY_MS).toISOString();
}

export async function kvGetJson<T>(kv: KvStore, key: string): Promise<T | null> {
  const raw = await kv.get(key);
  if (typeof raw !== "string" || !raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function kvPutJson<T>(kv: KvStore, key: string, value: T, expirationTtl?: number): Promise<void> {
  await kv.put(key, JSON.stringify(value), expirationTtl ? { expirationTtl: Math.max(60, Math.floor(expirationTtl)) } : undefined);
}

export async function kvListKeys(kv: KvStore, prefix: string): Promise<string[]> {
  const names: string[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 50; page += 1) {
    const result = await kv.list(cursor ? { prefix, cursor } : { prefix });
    for (const key of result.keys ?? []) {
      if (key && typeof key.name === "string") names.push(key.name);
    }
    if (result.list_complete || !result.cursor) break;
    cursor = result.cursor;
  }
  return names;
}

/** Keep KV values free of accidentally interpolated secrets. */
export function redactSecrets(text: string, env: WorkerEnv): string {
  let out = text;
  for (const value of [
    env.ADMIN_TOKEN,
    env.OPENAI_API_KEY,
    env.ANTHROPIC_API_KEY,
    env.GEMINI_API_KEY,
    env.XAI_API_KEY,
    env.OPENROUTER_API_KEY,
    env.TYPHOON_API_KEY,
    env.THAILLM_API_KEY,
    env.OPENCODE_API_KEY,
    env.OPEND_API_KEY,
    env.EPO_OPS_KEY,
    env.EPO_OPS_SECRET,
    env.LENS_API_TOKEN,
  ]) {
    if (typeof value === "string" && value.length >= 4) {
      out = out.split(value).join("[redacted]");
    }
  }
  return out;
}
