// One fetch wrapper for the whole live layer: timeout, one retry with backoff on
// 5xx/429/network errors, per-session in-memory cache keyed by source + URL, and
// an envelope result. Nothing here throws to the UI.

import type { Envelope } from "./types";

export interface FetchJsonOptions {
  timeoutMs?: number;
  cache?: RequestCache;
  retries?: number;
  retryDelayMs?: number;
  /** Query parameter added to retries after a network error, to skip a cached response without CORS headers. */
  retryParam?: string;
}

export interface FetcherConfig {
  fetchImpl?: (input: string, init?: RequestInit) => Promise<Response>;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  retryDelayMs?: number;
}

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_RETRY_DELAY_MS = 700;
/** Largest Retry-After value honoured from a 429 response. */
export const MAX_RETRY_AFTER_MS = 60_000;
/** Cap on total retry waiting inside one UI request; longer waits are surfaced. */
export const MAX_TOTAL_WAIT_MS = 10_000;

let fetchImpl: (input: string, init?: RequestInit) => Promise<Response> = (input, init) => globalThis.fetch(input, init);
let nowFn: () => Date = () => new Date();
let sleepFn: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let defaultTimeoutMs = DEFAULT_TIMEOUT_MS;
let defaultRetryDelayMs = DEFAULT_RETRY_DELAY_MS;

// Per-session cache. Values are in-flight or settled promises so concurrent
// callers for the same source+URL share one request. Failed envelopes are
// evicted so a later user action can retry.
const cache = new Map<string, Promise<Envelope<unknown>>>();

function cacheKey(source: string, url: string): string {
  return `${source}\u0000${url}`;
}

export function configureFetcher(config: FetcherConfig): void {
  if (config.fetchImpl) fetchImpl = config.fetchImpl;
  if (config.now) nowFn = config.now;
  if (config.sleep) sleepFn = config.sleep;
  if (config.timeoutMs !== undefined) defaultTimeoutMs = config.timeoutMs;
  if (config.retryDelayMs !== undefined) defaultRetryDelayMs = config.retryDelayMs;
}

/** Restore defaults and drop the cache (tests). */
export function resetFetcher(): void {
  fetchImpl = (input, init) => globalThis.fetch(input, init);
  nowFn = () => new Date();
  sleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  defaultTimeoutMs = DEFAULT_TIMEOUT_MS;
  defaultRetryDelayMs = DEFAULT_RETRY_DELAY_MS;
  cache.clear();
}

export function clearCache(): void {
  cache.clear();
}

export function cacheSize(): number {
  return cache.size;
}

function nowIso(): string {
  return nowFn().toISOString();
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

/** Parse Retry-After (seconds or HTTP date) into milliseconds, or null. */
function parseRetryAfterMs(header: string | null): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(header);
  if (Number.isFinite(date)) return Math.max(0, date - nowFn().getTime());
  return null;
}

interface ErrorDetail {
  message: string;
  code?: string;
}

async function detailFromBody(response: Response): Promise<ErrorDetail> {
  try {
    const body = (await response.json()) as {
      error?: { message?: string; code?: string } | string;
      message?: unknown;
      code?: unknown;
    };
    if (body && typeof body.error === "object" && body.error) {
      return {
        message: typeof body.error.message === "string" ? body.error.message : "",
        ...(typeof body.error.code === "string" && body.error.code ? { code: body.error.code } : {}),
      };
    }
    if (body && typeof body.error === "string") {
      return {
        message: body.error,
        ...(typeof body.code === "string" && body.code ? { code: body.code } : {}),
      };
    }
    if (body && typeof body.message === "string") {
      return {
        message: body.message,
        ...(typeof body.code === "string" && body.code ? { code: body.code } : {}),
      };
    }
  } catch {
    // Body is not JSON or unreadable; the status alone is the message.
  }
  return { message: "" };
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

interface OnceResult<T> {
  envelope: Envelope<T>;
  retryable: boolean;
  /** Clamped server-requested wait in ms for 429, or null when absent/not 429. */
  retryAfterMs: number | null;
}

async function requestOnce<T>(url: string, source: string, timeoutMs: number, requestCache?: RequestCache, requestUrl = url): Promise<OnceResult<T>> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      reject(new Error(`Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([
      fetchImpl(requestUrl, { method: "GET", headers: { accept: "application/json" }, signal: controller.signal, ...(requestCache ? { cache: requestCache } : {}) }),
      timeout,
    ]);
    if (!response.ok) {
      const detail = await detailFromBody(response);
      const parsedRetry =
        response.status === 429 ? parseRetryAfterMs(response.headers.get("retry-after")) : null;
      const retryAfterMs = parsedRetry === null ? null : Math.min(Math.max(parsedRetry, 0), MAX_RETRY_AFTER_MS);
      const retryAfterSeconds =
        retryAfterMs === null ? undefined : Math.max(1, Math.ceil(retryAfterMs / 1000));
      return {
        envelope: {
          data: null,
          source,
          url,
          fetchedAt: nowIso(),
          error: `HTTP ${response.status}${detail.message ? `: ${detail.message}` : ""}`,
          status: response.status,
          ...(detail.code ? { errorCode: detail.code } : {}),
          ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
        },
        retryable: isRetryableStatus(response.status),
        retryAfterMs,
      };
    }
    let parsed: T;
    try {
      parsed = (await response.json()) as T;
    } catch (error) {
      return {
        envelope: {
          data: null,
          source,
          url,
          fetchedAt: nowIso(),
          error: `Invalid JSON response: ${errorMessage(error)}`,
          status: response.status,
        },
        retryable: false,
        retryAfterMs: null,
      };
    }
    return {
      envelope: { data: parsed, source, url, fetchedAt: nowIso(), status: response.status },
      retryable: false,
      retryAfterMs: null,
    };
  } catch (error) {
    const message = errorMessage(error);
    const timeoutMessage = `Request timed out after ${timeoutMs}ms`;
    return {
      envelope: {
        data: null,
        source,
        url,
        fetchedAt: nowIso(),
        error: timedOut || message.toLowerCase().includes("timed out") ? timeoutMessage : `Network error: ${message}`,
      },
      retryable: true,
      retryAfterMs: null,
    };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Fetch JSON as an envelope. Cached per session by source label and exact URL.
 * Retries once (by default) on 5xx, 429, timeout or network errors with
 * backoff. A 429 Retry-After is honoured up to 60 s, but total retry waiting
 * inside one request is capped at 10 s: a longer wait returns an error envelope
 * with `retryAfterSeconds` for the UI ("rate limited, try again in N s").
 */
export function fetchJson<T>(url: string, source: string, options: FetchJsonOptions = {}): Promise<Envelope<T>> {
  const key = cacheKey(source, url);
  const useCache = options.cache !== "no-store";
  const cached = useCache ? cache.get(key) : undefined;
  if (cached) return cached as Promise<Envelope<T>>;

  const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
  const retries = options.retries ?? 1;
  const retryDelayMs = options.retryDelayMs ?? defaultRetryDelayMs;

  const promise = (async (): Promise<Envelope<T>> => {
    let attempt = 0;
    let waitedMs = 0;
    let requestUrl = url;
    for (;;) {
      const result = await requestOnce<T>(url, source, timeoutMs, options.cache, requestUrl);
      if (!result.retryable || attempt >= retries) return result.envelope;
      const is429 = result.envelope.status === 429;
      const delay =
        is429 && result.retryAfterMs !== null ? result.retryAfterMs : retryDelayMs * 2 ** attempt;
      if (waitedMs + delay > MAX_TOTAL_WAIT_MS) {
        if (is429) {
          const seconds = Math.max(1, Math.ceil(delay / 1000));
          return { ...result.envelope, retryAfterSeconds: seconds };
        }
        return result.envelope;
      }
      if (delay > 0) await sleepFn(delay);
      waitedMs += delay;
      attempt += 1;
      if (options.retryParam && result.envelope.status === undefined) {
        requestUrl = `${url}${url.includes("?") ? "&" : "?"}${options.retryParam}=${nowFn().getTime()}-${attempt}`;
      }
    }
  })();

  if (!useCache) return promise;
  cache.set(key, promise as Promise<Envelope<unknown>>);
  void promise.then((envelope) => {
    if (envelope.error && cache.get(key) === promise) cache.delete(key);
  });
  return promise;
}

/** Error envelope for local validation failures (no request made). */
export function localErrorEnvelope<T>(source: string, url: string, message: string): Envelope<T> {
  return { data: null, source, url, fetchedAt: nowIso(), error: message };
}
