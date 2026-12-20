// Cloudflare Worker: Market Window live API proxy for EPO Open Patent Services.
// Routes (GET only):
//   /api/health
//   /api/epo/family/:pub
//   /api/epo/claims/:pub
//   /api/epo/description/:pub
// Every response is JSON in the shared Envelope shape. No EPO credentials,
// tokens or secrets are ever returned or logged.

import { handleEgpContractsRequest } from "./egp";
import { handleEpoRequest, type EpoRoute } from "./epo";
import type { Envelope, WorkerEnv } from "./types";

export type { WorkerEnv } from "./types";

export const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:5173", "http://localhost:4173"];
export const DEFAULT_RATE_LIMIT_MAX = 60;
export const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 600;
const API_SOURCE = "Market Window API";
const MAX_RATE_WINDOW_ENTRIES = 5_000;

// ---------------------------------------------------------------------------
// CORS allowlist
// ---------------------------------------------------------------------------

export function allowedOrigins(env: WorkerEnv): string[] {
  const raw = env.ALLOWED_ORIGINS;
  if (typeof raw !== "string" || !raw.trim()) return [...DEFAULT_ALLOWED_ORIGINS];
  const parsed = raw
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0 && origin !== "*");
  return parsed.length > 0 ? parsed : [...DEFAULT_ALLOWED_ORIGINS];
}

function corsHeaders(origin: string | null, env: WorkerEnv): Record<string, string> {
  const headers: Record<string, string> = { Vary: "Origin" };
  if (origin && allowedOrigins(env).includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Expose-Headers"] = "Retry-After";
  }
  return headers;
}

// ---------------------------------------------------------------------------
// Per-IP fixed-window rate limit
// ---------------------------------------------------------------------------

interface RateWindow {
  count: number;
  resetAt: number;
}

const rateWindows = new Map<string, RateWindow>();

/** Clear the in-memory rate-limit map (tests only). */
export function resetWorkerStateForTests(): void {
  rateWindows.clear();
}

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(ip: string, env: WorkerEnv, now: number = Date.now()): RateLimitDecision {
  const limit = positiveInt(env.RATE_LIMIT_MAX, DEFAULT_RATE_LIMIT_MAX);
  const windowMs = positiveInt(env.RATE_LIMIT_WINDOW_SECONDS, DEFAULT_RATE_LIMIT_WINDOW_SECONDS) * 1000;

  if (rateWindows.size > MAX_RATE_WINDOW_ENTRIES) {
    for (const [key, value] of rateWindows) {
      if (value.resetAt <= now) rateWindows.delete(key);
    }
    if (rateWindows.size > MAX_RATE_WINDOW_ENTRIES) rateWindows.clear();
  }

  const key = ip || "unknown";
  let window = rateWindows.get(key);
  if (!window || window.resetAt <= now) {
    window = { count: 0, resetAt: now + windowMs };
    rateWindows.set(key, window);
  }
  if (window.count >= limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((window.resetAt - now) / 1000)),
    };
  }
  window.count += 1;
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - window.count),
    retryAfterSeconds: Math.max(1, Math.ceil((window.resetAt - now) / 1000)),
  };
}

function clientIp(request: Request): string {
  const direct = request.headers.get("cf-connecting-ip");
  if (direct && direct.trim()) return direct.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return "local";
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

function nowIso(): string {
  return new Date().toISOString();
}

function localError(url: string, message: string, status: number, errorCode: string): Envelope<never> {
  return { data: null, source: API_SOURCE, url, fetchedAt: nowIso(), error: message, status, errorCode };
}

function jsonResponse(
  body: unknown,
  status: number,
  headers: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

function envelopeResponse(envelope: Envelope<unknown>, origin: string | null, env: WorkerEnv): Response {
  const ok = !envelope.error && envelope.data !== null;
  const rawStatus = ok ? 200 : (envelope.status ?? 502);
  const status = rawStatus >= 200 && rawStatus <= 599 ? rawStatus : 502;
  const headers: Record<string, string> = { ...corsHeaders(origin, env) };
  if (envelope.retryAfterSeconds !== undefined) {
    headers["Retry-After"] = String(Math.max(1, Math.ceil(envelope.retryAfterSeconds)));
  }
  return jsonResponse(envelope, status, headers);
}

const EPO_ROUTES: Record<string, EpoRoute> = {
  family: "family",
  claims: "claims",
  description: "description",
};

// ---------------------------------------------------------------------------
// Request handler
// ---------------------------------------------------------------------------

export async function handleRequest(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const originAllowed = origin === null || allowedOrigins(env).includes(origin);

  // Preflight never reaches EPO and never uses "*".
  if (request.method === "OPTIONS") {
    if (!originAllowed) {
      return jsonResponse(localError(request.url, "Origin not allowed", 403, "CORS_FORBIDDEN"), 403, corsHeaders(origin, env));
    }
    return new Response(null, {
      status: 204,
      headers: {
        ...corsHeaders(origin, env),
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "accept, content-type",
        "Access-Control-Max-Age": "86400",
        "cache-control": "no-store",
      },
    });
  }

  if (url.pathname === "/api/health") {
    if (request.method !== "GET") {
      return jsonResponse(localError(request.url, "Method not allowed", 405, "METHOD_NOT_ALLOWED"), 405, {
        ...corsHeaders(origin, env),
        Allow: "GET, OPTIONS",
      });
    }
    return jsonResponse({ ok: true }, 200, { ...corsHeaders(origin, env), "cache-control": "no-store" });
  }

  if (!originAllowed) {
    return jsonResponse(localError(request.url, "Origin not allowed", 403, "CORS_FORBIDDEN"), 403, corsHeaders(origin, env));
  }

  if (request.method !== "GET") {
    return jsonResponse(localError(request.url, "Method not allowed", 405, "METHOD_NOT_ALLOWED"), 405, {
      ...corsHeaders(origin, env),
      Allow: "GET, OPTIONS",
    });
  }

  const match = /^\/api\/epo\/([^/]+)\/([^/]+)\/?$/.exec(url.pathname);
  const route = match ? EPO_ROUTES[match[1]] : undefined;
  const isEgp = /^\/api\/egp\/contracts\/?$/.test(url.pathname);
  if ((!match || !route) && !isEgp) {
    return envelopeResponse(localError(request.url, "Not found", 404, "ROUTE_NOT_FOUND"), origin, env);
  }

  const rate = checkRateLimit(clientIp(request), env);
  if (!rate.allowed) {
    const envelope: Envelope<never> = {
      data: null,
      source: API_SOURCE,
      url: request.url,
      fetchedAt: nowIso(),
      error: `Rate limit exceeded; retry after ${rate.retryAfterSeconds}s`,
      status: 429,
      errorCode: "RATE_LIMITED",
      retryAfterSeconds: rate.retryAfterSeconds,
    };
    return envelopeResponse(envelope, origin, env);
  }

  if (isEgp) {
    const envelope = await handleEgpContractsRequest(request.url, env);
    return envelopeResponse(envelope, origin, env);
  }

  if (!match || !route) {
    return envelopeResponse(localError(request.url, "Not found", 404, "ROUTE_NOT_FOUND"), origin, env);
  }

  let rawPub: string;
  try {
    rawPub = decodeURIComponent(match[2]);
  } catch {
    return envelopeResponse(
      localError(request.url, "Invalid publication number encoding", 400, "INVALID_PUBLICATION"),
      origin,
      env,
    );
  }

  const envelope = await handleEpoRequest(route, rawPub, request.url, env);
  return envelopeResponse(envelope, origin, env);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleRequest(request, env);
  },
};
