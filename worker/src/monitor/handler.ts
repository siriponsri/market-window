// HTTP route handler and scheduled entry point for the monitor.

import type { Envelope, KvStore, WorkerEnv } from "../types";
import { bangkokDate, readLimits } from "./kv";
import type { MonitorReport, WatchItem } from "./model";
import { runMonitorItem, runScheduledMonitor, type ScheduledSummary } from "./report";
import {
  REPORT_DATE_PATTERN,
  REPORT_ID_PATTERN,
  addWatchItem,
  getReport,
  getWatchItem,
  isActive,
  listReports,
  listWatchItems,
  nextRunAt,
} from "./store";

export const MONITOR_SOURCE = "Market Window monitor";

function envelope<T>(data: T | null, requestUrl: string, now: Date, extra: Partial<Envelope<T>> = {}): Envelope<T> {
  return {
    data,
    source: MONITOR_SOURCE,
    url: requestUrl,
    fetchedAt: now.toISOString(),
    ...extra,
  };
}

function failure<T>(requestUrl: string, now: Date, message: string, status: number, errorCode: string, retryAfterSeconds?: number): Envelope<T> {
  return envelope<T>(null, requestUrl, now, {
    error: message,
    status,
    errorCode,
    ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
  });
}

function clientIp(request: Request): string {
  const direct = request.headers.get("cf-connecting-ip");
  if (direct && direct.trim()) return direct.trim();
  return "local";
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function adminTokenFrom(request: Request): string {
  const header = request.headers.get("authorization");
  if (header && header.startsWith("Bearer ")) return header.slice(7).trim();
  const alt = request.headers.get("x-admin-token");
  return alt ? alt.trim() : "";
}

export interface WatchView extends WatchItem {
  expired: boolean;
  nextRunAt: string;
}

export function watchView(item: WatchItem, now: Date): WatchView {
  return { ...item, expired: !isActive(item, now), nextRunAt: nextRunAt(item, now) };
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const text = await request.text();
    if (!text || text.length > 4096) return null;
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function decodeSegment(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export async function handleMonitorRequest(
  request: Request,
  env: WorkerEnv,
  url: URL,
  now: Date = new Date(),
): Promise<Envelope<unknown>> {
  const path = url.pathname;
  const method = request.method;

  const watchRoute = /^\/api\/monitor\/watch\/?$/.test(path);
  const reportsRoute = /^\/api\/monitor\/reports\/([^/]+)\/?$/.exec(path);
  const reportRoute = /^\/api\/monitor\/reports\/([^/]+)\/([^/]+)\/?$/.exec(path);
  const runRoute = /^\/api\/monitor\/run\/([^/]+)\/?$/.exec(path);

  if (watchRoute) {
    if (method !== "GET" && method !== "POST") {
      return failure(request.url, now, "Method not allowed", 405, "METHOD_NOT_ALLOWED");
    }
  } else if (reportsRoute || reportRoute) {
    if (method !== "GET") return failure(request.url, now, "Method not allowed", 405, "METHOD_NOT_ALLOWED");
  } else if (runRoute) {
    if (method !== "POST") return failure(request.url, now, "Method not allowed", 405, "METHOD_NOT_ALLOWED");
  } else {
    return failure(request.url, now, "Not found", 404, "ROUTE_NOT_FOUND");
  }

  const kv: KvStore | undefined = env.MONITOR_KV;
  if (!kv) {
    return failure(request.url, now, "Monitor storage is not configured", 503, "MONITOR_NOT_CONFIGURED");
  }

  if (watchRoute) {
    const limits = readLimits(env);
    if (method === "GET") {
      const items = await listWatchItems(kv, now);
      const views = items.map((item) => watchView(item, now));
      return envelope(
        {
          items: views,
          limits: {
            maxActive: limits.maxActive,
            activeCount: views.length,
            addPerIpPerDay: limits.addPerIpPerDay,
            ttlDays: limits.ttlDays,
          },
        },
        request.url,
        now,
      );
    }
    const body = await readJsonBody(request);
    if (!body) return failure(request.url, now, "Request body must be a JSON object", 400, "INVALID_JSON");
    const result = await addWatchItem(env, kv, {
      ingredient: body.ingredient,
      frequency: body.frequency,
      weekday: body.weekday,
      ip: clientIp(request),
      now,
    });
    if (!result.ok) {
      return failure(request.url, now, result.message, result.status, result.errorCode, result.retryAfterSeconds);
    }
    return envelope(
      {
        item: watchView(result.data.item, now),
        existing: result.data.existing,
        limits: result.data.limits,
      },
      request.url,
      now,
    );
  }

  if (reportsRoute) {
    const rawId = decodeSegment(reportsRoute[1]);
    if (!rawId || !REPORT_ID_PATTERN.test(rawId)) {
      return failure(request.url, now, "Invalid watch id", 400, "INVALID_ID");
    }
    const history = await listReports(kv, rawId);
    const latest: MonitorReport | null = history.length > 0 ? await getReport(kv, rawId, history[0].date) : null;
    return envelope({ id: rawId, latest, history }, request.url, now);
  }

  if (reportRoute) {
    const rawId = decodeSegment(reportRoute[1]);
    const date = decodeSegment(reportRoute[2]);
    if (!rawId || !REPORT_ID_PATTERN.test(rawId)) {
      return failure(request.url, now, "Invalid watch id", 400, "INVALID_ID");
    }
    if (!date || !REPORT_DATE_PATTERN.test(date)) {
      return failure(request.url, now, "Invalid report date (use YYYY-MM-DD)", 400, "INVALID_DATE");
    }
    const report = await getReport(kv, rawId, date);
    if (!report) return failure(request.url, now, "Report not found", 404, "REPORT_NOT_FOUND");
    return envelope(report, request.url, now);
  }

  // POST /api/monitor/run/:id
  const configuredAdmin = typeof env.ADMIN_TOKEN === "string" ? env.ADMIN_TOKEN.trim() : "";
  if (!configuredAdmin) {
    return failure(request.url, now, "Manual run is not configured", 503, "ADMIN_NOT_CONFIGURED");
  }
  const supplied = adminTokenFrom(request);
  if (!supplied || !safeEqual(supplied, configuredAdmin)) {
    return failure(request.url, now, "Admin token required", 403, "ADMIN_FORBIDDEN");
  }
  const rawId = runRoute ? decodeSegment(runRoute[1]) : null;
  if (!rawId || !REPORT_ID_PATTERN.test(rawId)) {
    return failure(request.url, now, "Invalid watch id", 400, "INVALID_ID");
  }
  const item = await getWatchItem(kv, rawId);
  if (!item || !isActive(item, now)) {
    return failure(request.url, now, "Watch item not found or expired", 404, "WATCH_NOT_FOUND");
  }
  try {
    const outcome = await runMonitorItem(env, kv, item, now);
    return envelope(
      { report: outcome.report, item: watchView(outcome.item, now) },
      request.url,
      now,
    );
  } catch {
    return failure(request.url, now, "Monitor run failed", 500, "RUN_FAILED");
  }
}

export async function handleScheduled(env: WorkerEnv, scheduledTime: Date | number = new Date()): Promise<ScheduledSummary> {
  const now = scheduledTime instanceof Date ? scheduledTime : new Date(scheduledTime);
  return runScheduledMonitor(env, now);
}

export function reportDate(now: Date): string {
  return bangkokDate(now);
}
