// Monitor page logic and API client. Pure helpers first (unit-tested without
// the network), then the Worker client. All text is rendered as text; only
// absolute http(s) URLs are ever offered as links.

import type { Lang } from "./dates.ts";
import { fetchJson, localErrorEnvelope } from "./live/fetcher.ts";
import type { Envelope } from "./live/types.ts";
import type { MonitorKey } from "./strings/monitor.ts";

export const MONITOR_SOURCE = "Market Window monitor";
export const MONITOR_NOT_CONFIGURED = "monitor service not configured";

export type MonitorFrequency = "daily" | "weekly";
export type MonitorSourceKind = "official" | "web";

export interface MonitorSource {
  url: string;
  label: string;
  kind: MonitorSourceKind;
}

export interface MonitorReportItem {
  text: string;
  textEn: string;
  sources: MonitorSource[];
}

export interface MonitorSections {
  marketTrend: MonitorReportItem[];
  patentTrend: MonitorReportItem[];
  summary: MonitorReportItem[];
  nextActions: MonitorReportItem[];
}

export interface MonitorProviderUse {
  provider: string;
  model: string;
}

export interface WatchItemView {
  id: string;
  ingredient: string;
  rxcui: string | null;
  frequency: MonitorFrequency;
  weekday: number | null;
  createdAt: string;
  expiresAt: string;
  lastRunAt: string | null;
  lastReportDate: string | null;
  expired?: boolean;
  nextRunAt?: string;
}

export interface WatchListLimits {
  maxActive: number;
  activeCount: number;
  addPerIpPerDay: number;
  ttlDays: number;
}

export interface WatchListData {
  items: WatchItemView[];
  limits?: Partial<WatchListLimits>;
}

export interface AddWatchData {
  item: WatchItemView;
  existing: boolean;
  limits?: {
    maxActive: number;
    addPerIpPerDay: number;
    ttlDays: number;
    activeCount: number;
    addedToday: number;
  };
}

export interface MonitorHistoryEntry {
  date: string;
  generatedAt: string;
  callCount: number;
  droppedCount: number;
  skipped: boolean;
  providers: { research: MonitorProviderUse | null; writer: MonitorProviderUse | null };
}

export interface MonitorReport {
  id: string;
  ingredient: string;
  date: string;
  generatedAt: string;
  providers: { research: MonitorProviderUse | null; writer: MonitorProviderUse | null };
  callCount: number;
  droppedCount: number;
  skipped: boolean;
  skipReason?: string;
  sections: MonitorSections;
  errors?: string[];
}

export interface ReportIndexData {
  id: string;
  latest: MonitorReport | null;
  history: MonitorHistoryEntry[];
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

/** Only absolute http(s) URLs are link-safe. Rejects javascript:, data:, relative and malformed URLs. */
export function isSafeHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const text = value.trim();
  if (!text) return false;
  try {
    const parsed = new URL(text);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export interface WatchFormInput {
  ingredient: string;
  frequency: string;
  weekday: number | string | null | undefined;
}

export type WatchFormResult =
  | { ok: true; value: { ingredient: string; frequency: MonitorFrequency; weekday: number | null } }
  | { ok: false; errorKey: MonitorKey };

export function validateWatchForm(input: WatchFormInput): WatchFormResult {
  const ingredient = typeof input.ingredient === "string" ? input.ingredient.trim() : "";
  if (ingredient.length < 2 || ingredient.length > 80) return { ok: false, errorKey: "monErrIngredient" };
  const frequency = input.frequency === "daily" || input.frequency === "weekly" ? input.frequency : null;
  if (!frequency) return { ok: false, errorKey: "monErrFrequency" };
  if (frequency === "daily") return { ok: true, value: { ingredient, frequency, weekday: null } };
  const raw = input.weekday;
  const weekday = raw === null || raw === undefined || raw === "" ? Number.NaN : Number(raw);
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return { ok: false, errorKey: "monErrWeekday" };
  return { ok: true, value: { ingredient, frequency, weekday } };
}

/** Filter untrusted report items down to safe strings and http(s) sources. */
export function sanitiseReportItems(raw: unknown): MonitorReportItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MonitorReportItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const text = typeof item.text === "string" ? item.text : "";
    const textEn = typeof item.textEn === "string" ? item.textEn : "";
    if (!text.trim() && !textEn.trim()) continue;
    const sources: MonitorSource[] = [];
    if (Array.isArray(item.sources)) {
      for (const candidate of item.sources) {
        if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) continue;
        const source = candidate as Record<string, unknown>;
        if (!isSafeHttpUrl(source.url)) continue;
        const kind = source.kind === "official" || source.kind === "web" ? source.kind : null;
        if (!kind) continue;
        const url = (source.url as string).trim();
        if (sources.some((existing) => existing.url === url && existing.kind === kind)) continue;
        const label = typeof source.label === "string" && source.label.trim() ? source.label.trim().slice(0, 200) : url;
        sources.push({ url, label, kind });
      }
    }
    if (sources.length === 0) continue;
    out.push({ text, textEn, sources });
  }
  return out;
}

export function sanitiseSections(sections: unknown): MonitorSections {
  const root = sections && typeof sections === "object" && !Array.isArray(sections) ? (sections as Record<string, unknown>) : {};
  return {
    marketTrend: sanitiseReportItems(root.marketTrend),
    patentTrend: sanitiseReportItems(root.patentTrend),
    summary: sanitiseReportItems(root.summary),
    nextActions: sanitiseReportItems(root.nextActions),
  };
}

export function providerLabel(use: MonitorProviderUse | null | undefined, lang: Lang): string {
  if (!use || !use.provider || !use.model) return lang === "th" ? "ไม่มีข้อมูล" : "not recorded";
  return `${use.provider} (${use.model})`;
}

export function formatMonitorDate(value: string | null | undefined, lang: Lang): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return typeof value === "string" ? value : "";
  const locale = lang === "th" ? "th-TH-u-ca-buddhist-nu-latn" : "en-GB";
  try {
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Bangkok",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace("T", " ");
  }
}

export function formatReportDay(date: string, lang: Lang): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  const parsed = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(parsed.getTime())) return date;
  const locale = lang === "th" ? "th-TH-u-ca-buddhist-nu-latn" : "en-GB";
  try {
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(parsed);
  } catch {
    return date;
  }
}

/** Shows ISO dates inside report text the way the rest of the page writes dates, kept on one line. */
export function localiseDates(text: string, lang: Lang): string {
  return text.replace(/(?<![\w-])\d{4}-\d{2}-\d{2}(?![\w-])/g, (iso) => formatReportDay(iso, lang).replaceAll(" ", "\u00a0"));
}

export function nextRunForItem(item: Pick<WatchItemView, "frequency" | "weekday" | "nextRunAt">, now: Date = new Date()): string | null {
  if (typeof item.nextRunAt === "string" && Number.isFinite(Date.parse(item.nextRunAt))) return item.nextRunAt;
  const run = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 0, 0, 0));
  if (item.frequency === "daily") {
    if (run.getTime() <= now.getTime()) run.setUTCDate(run.getUTCDate() + 1);
    return run.toISOString();
  }
  const target = typeof item.weekday === "number" ? item.weekday : 1;
  // The UTC run at 23:00 belongs to the following Bangkok calendar day.
  const delta = (target - (run.getUTCDay() + 1) + 7) % 7;
  run.setUTCDate(run.getUTCDate() + delta);
  if (run.getTime() <= now.getTime()) run.setUTCDate(run.getUTCDate() + 7);
  return run.toISOString();
}

export function watchPath(): string {
  return "/api/monitor/watch";
}

export function reportsPath(id: string): string {
  return `/api/monitor/reports/${encodeURIComponent(id)}`;
}

export function reportPath(id: string, date: string): string {
  return `/api/monitor/reports/${encodeURIComponent(id)}/${encodeURIComponent(date)}`;
}

export function runPath(id: string): string {
  return `/api/monitor/run/${encodeURIComponent(id)}`;
}

// ---------------------------------------------------------------------------
// Worker client (envelope pattern, no throw to the UI)
// ---------------------------------------------------------------------------

interface WorkerEnvelope<T> {
  data: T | null;
  source?: string;
  url?: string;
  fetchedAt?: string;
  error?: string;
  status?: number;
  errorCode?: string;
  retryAfterSeconds?: number;
}

function apiBase(): string {
  const raw = import.meta.env.VITE_MW_API_BASE;
  if (typeof raw !== "string") return "";
  return raw.trim().replace(/\/+$/, "");
}

function isWorkerEnvelope(value: unknown): value is WorkerEnvelope<unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    "data" in value &&
    typeof (value as { source?: unknown }).source === "string"
  );
}

function unwrap<T>(outer: Envelope<WorkerEnvelope<T>>, path: string): Envelope<T> {
  if (outer.error || !outer.data) return outer as unknown as Envelope<T>;
  const payload = outer.data;
  if (!isWorkerEnvelope(payload)) return outer as unknown as Envelope<T>;
  if (payload.error || payload.data === null) {
    return {
      ...outer,
      data: null,
      error: payload.error ?? outer.error ?? "Empty response from monitor service",
      ...(payload.source ? { source: payload.source } : {}),
      ...(payload.errorCode ? { errorCode: payload.errorCode } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.retryAfterSeconds !== undefined ? { retryAfterSeconds: payload.retryAfterSeconds } : {}),
    };
  }
  return {
    ...outer,
    data: payload.data,
    source: payload.source ?? outer.source,
    url: payload.url ?? outer.url,
    fetchedAt: payload.fetchedAt ?? outer.fetchedAt,
    ...(payload.errorCode ? { errorCode: payload.errorCode } : {}),
    ...(payload.status !== undefined ? { status: payload.status } : {}),
    ...(payload.retryAfterSeconds !== undefined ? { retryAfterSeconds: payload.retryAfterSeconds } : {}),
  };
}

function unconfigured<T>(path: string): Envelope<T> {
  return localErrorEnvelope<T>(MONITOR_SOURCE, path, MONITOR_NOT_CONFIGURED);
}

export async function fetchWatchList(): Promise<Envelope<WatchListData>> {
  const base = apiBase();
  const path = watchPath();
  if (!base) return unconfigured(path);
  const outer = await fetchJson<WorkerEnvelope<WatchListData>>(`${base}${path}`, MONITOR_SOURCE, { cache: "no-store" });
  return unwrap(outer, path);
}

export async function addWatch(input: { ingredient: string; frequency: MonitorFrequency; weekday: number | null }): Promise<Envelope<AddWatchData>> {
  const base = apiBase();
  const path = watchPath();
  if (!base) return unconfigured(path);
  const url = `${base}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
  } catch {
    return { data: null, source: MONITOR_SOURCE, url, fetchedAt: new Date().toISOString(), error: "Network error" };
  } finally {
    clearTimeout(timer);
  }
  const fetchedAt = new Date().toISOString();
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { data: null, source: MONITOR_SOURCE, url, fetchedAt, error: `Invalid response (HTTP ${response.status})`, status: response.status };
  }
  if (!isWorkerEnvelope(payload)) {
    return { data: null, source: MONITOR_SOURCE, url, fetchedAt, error: `Unexpected response (HTTP ${response.status})`, status: response.status };
  }
  if (payload.error || payload.data === null) {
    return {
      data: null,
      source: payload.source ?? MONITOR_SOURCE,
      url: payload.url ?? url,
      fetchedAt: payload.fetchedAt ?? fetchedAt,
      error: payload.error ?? "Monitor request failed",
      status: payload.status ?? response.status,
      ...(payload.errorCode ? { errorCode: payload.errorCode } : {}),
      ...(payload.retryAfterSeconds !== undefined ? { retryAfterSeconds: payload.retryAfterSeconds } : {}),
    };
  }
  return {
    data: payload.data as AddWatchData,
    source: payload.source ?? MONITOR_SOURCE,
    url: payload.url ?? url,
    fetchedAt: payload.fetchedAt ?? fetchedAt,
    ...(payload.status !== undefined ? { status: payload.status } : {}),
  };
}

export async function fetchReportIndex(id: string): Promise<Envelope<ReportIndexData>> {
  const base = apiBase();
  const path = reportsPath(id);
  if (!base) return unconfigured(path);
  const outer = await fetchJson<WorkerEnvelope<ReportIndexData>>(`${base}${path}`, MONITOR_SOURCE, { cache: "no-store" });
  return unwrap(outer, path);
}

export async function fetchReport(id: string, date: string): Promise<Envelope<MonitorReport>> {
  const base = apiBase();
  const path = reportPath(id, date);
  if (!base) return unconfigured(path);
  const outer = await fetchJson<WorkerEnvelope<MonitorReport>>(`${base}${path}`, MONITOR_SOURCE, { cache: "no-store" });
  return unwrap(outer, path);
}
