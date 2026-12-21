// Lens.org Patent API client for the Market Window Worker (LIVE-3e).
//
// Documentation read 21 Dec 2026:
//   https://docs.api.lens.org/getting-started.html
//   https://docs.api.lens.org/request-patent.html
//   https://docs.api.lens.org/response-patent.html
//   https://docs.api.lens.org/examples-patent.html
//
// Endpoint: POST https://api.lens.org/patent/search
// Auth:     Authorization: Bearer <LENS_API_TOKEN>
// Body:     query.bool.must [term jurisdiction, term doc_number], include,
//           size. The token lives only in Worker secrets and is never placed in
//           envelopes, cache keys, logs or error strings. Upstream bodies are
//           never forwarded to the browser.
//
// Output is always an Envelope<FullTextData>, matching the EPO text routes.

import { parsePublication, type ParsedPublication, type TextKind } from "./epo";
import type { Envelope, FullTextData, WorkerEnv } from "./types";

export const LENS_SEARCH_URL = "https://api.lens.org/patent/search";
export const LENS_SOURCE = "Lens.org Patent API";
export const LENS_PUBLIC_SEARCH_URL = "https://www.lens.org/lens/search/patent/list";
export const LENS_CACHE_TTL_SECONDS = 24 * 60 * 60;

const RESPONSE_CACHE_PREFIX = "https://market-window-live-api.internal/lens/response/";
const UPSTREAM_TIMEOUT_MS = 20_000;
const LENS_PAGE_SIZE = 25;
const API_SOURCE = "Market Window API";

const INVALID_PUBLICATION_MESSAGE =
  "Invalid publication number. Use a two-letter country code, 4-12 digits and an optional kind, e.g. EP2821418B1 or US8617595.";

export const LENS_INCLUDE_FIELDS = [
  "lens_id",
  "jurisdiction",
  "doc_number",
  "kind",
  "date_published",
  "doc_key",
  "biblio.invention_title",
  "claims.claims.claim_text",
  "description.text",
  "families.simple_family.members",
] as const;

export interface LensSearchBody {
  query: {
    bool: {
      must: Array<{ term: Record<string, string> }>;
    };
  };
  include: string[];
  size: number;
}

/** Public, key-free Lens page for a publication number. */
export function lensPublicUrl(pub: string): string {
  return `${LENS_PUBLIC_SEARCH_URL}?q=${encodeURIComponent(pub)}`;
}

/** Cache key for a route and normalised publication. Never contains a secret. */
export function lensResponseCacheKey(kind: TextKind, normalizedPub: string): string {
  return `${RESPONSE_CACHE_PREFIX}${kind}/${encodeURIComponent(normalizedPub)}`;
}

/** Request body for one publication lookup. Returns every kind for the number. */
export function buildLensSearchBody(parsed: ParsedPublication): LensSearchBody {
  return {
    query: {
      bool: {
        must: [
          { term: { jurisdiction: parsed.country } },
          { term: { doc_number: parsed.number } },
        ],
      },
    },
    include: [...LENS_INCLUDE_FIELDS],
    size: LENS_PAGE_SIZE,
  };
}

// ---------------------------------------------------------------------------
// Response parsing
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): string {
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function rawString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function collapse(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function splitParagraphs(value: string): string[] {
  const normalized = value.replace(/\r\n?/g, "\n");
  if (!normalized.trim()) return [];
  let parts = normalized.split(/\n\s*\n+/);
  if (parts.length === 1 && normalized.includes("\n")) {
    parts = normalized.split(/\n+/);
  }
  return parts.map(collapse).filter((part) => part.length > 0);
}

const CLAIM_NUMBER_PATTERN = /^\(?\d+[.)\]:]/;
const CLAIM_HEADING_PATTERN = /^what is claimed is:?$/i;

function addClaimParagraph(paragraphs: string[], body: string, explicitNumber: string): void {
  const cleaned = collapse(body);
  if (!cleaned || CLAIM_HEADING_PATTERN.test(cleaned)) return;
  if (CLAIM_NUMBER_PATTERN.test(cleaned)) {
    paragraphs.push(cleaned);
    return;
  }
  const number = explicitNumber || String(paragraphs.length + 1);
  paragraphs.push(`${number}. ${cleaned}`);
}

/**
 * Extract numbered claim paragraphs from a Lens record.
 * Documented shape: claims.claims[] where each entry has claim_text: string[].
 * Older/simplified shapes (claims.claim[], string entries or a bare
 * claim_text list) are accepted too. Unnumbered claims get sequential numbers.
 */
export function extractLensClaims(record: Record<string, unknown>): string[] {
  const root = record.claims;
  if (!root) return [];

  let groups: unknown[] = [];
  if (Array.isArray(root)) {
    groups = root;
  } else if (isRecord(root)) {
    if (Array.isArray(root.claims)) groups = root.claims;
    else if (Array.isArray(root.claim)) groups = root.claim;
    else if (Array.isArray(root.claim_text) || typeof root.claim_text === "string") groups = [root];
    else if (typeof root.text === "string") groups = [root];
  }

  const paragraphs: string[] = [];
  for (const group of groups) {
    if (typeof group === "string") {
      addClaimParagraph(paragraphs, group, "");
      continue;
    }
    if (!isRecord(group)) continue;
    const explicitNumber = rawString(group.num).trim().replace(/[.)]+$/, "");
    const rawTexts = Array.isArray(group.claim_text)
      ? group.claim_text
      : typeof group.claim_text === "string"
        ? [group.claim_text]
        : typeof group.text === "string"
          ? [group.text]
          : [];
    const pieces = rawTexts
      .filter((item): item is string => typeof item === "string")
      .flatMap((item) => splitParagraphs(item));
    if (pieces.length === 0) continue;

    const numberedCount = pieces.filter((piece) => CLAIM_NUMBER_PATTERN.test(piece)).length;
    if (pieces.length > 1 && numberedCount > 1) {
      // A single claim group carrying several numbered claims.
      let current = "";
      let currentNum = "";
      for (const piece of pieces) {
        if (CLAIM_NUMBER_PATTERN.test(piece)) {
          if (current) addClaimParagraph(paragraphs, current, currentNum);
          current = piece;
          currentNum = "";
        } else {
          current = current ? `${current} ${piece}` : piece;
        }
      }
      if (current) addClaimParagraph(paragraphs, current, currentNum);
    } else {
      addClaimParagraph(paragraphs, pieces.join(" "), explicitNumber);
    }
  }
  return paragraphs;
}

/**
 * Extract description paragraphs from a Lens record.
 * Documented shape: description.text (string). Paragraphs are separated by
 * blank lines, or by single newlines when no blank line is present.
 */
export function extractLensDescription(record: Record<string, unknown>): string[] {
  const root = record.description;
  let value = "";
  if (typeof root === "string") {
    value = root;
  } else if (isRecord(root)) {
    if (typeof root.text === "string") value = root.text;
    else if (Array.isArray(root.text)) value = root.text.filter((item): item is string => typeof item === "string").join("\n\n");
    else if (typeof root.description === "string") value = root.description;
  } else if (Array.isArray(root)) {
    value = root
      .map((item) => (typeof item === "string" ? item : isRecord(item) && typeof item.text === "string" ? item.text : ""))
      .filter((item) => item.length > 0)
      .join("\n\n");
  }
  return splitParagraphs(value);
}

function recordJurisdiction(record: Record<string, unknown>): string {
  return rawString(record.jurisdiction).trim().toUpperCase();
}

function recordDocNumber(record: Record<string, unknown>): string {
  const raw = typeof record.doc_number === "number" ? String(record.doc_number) : rawString(record.doc_number);
  return raw.replace(/[\s,]/g, "");
}

function recordKind(record: Record<string, unknown>): string {
  return rawString(record.kind).trim().toUpperCase();
}

function comparableNumber(value: string): string {
  return value.replace(/^0+(?=\d)/, "");
}

function matchesPublication(record: Record<string, unknown>, parsed: ParsedPublication): boolean {
  const jurisdiction = recordJurisdiction(record);
  if (jurisdiction && jurisdiction !== parsed.country) return false;
  const docNumber = recordDocNumber(record);
  if (docNumber && comparableNumber(docNumber) !== comparableNumber(parsed.number)) return false;
  return true;
}

/** Used publication in the compact EPO-style form, e.g. US8617595B2. */
export function lensRecordPublication(record: Record<string, unknown>): string {
  const jurisdiction = recordJurisdiction(record);
  const docNumber = recordDocNumber(record);
  const kind = recordKind(record);
  if (jurisdiction && docNumber) return `${jurisdiction}${docNumber}${kind}`;
  const docKey = rawString(record.doc_key).trim().toUpperCase();
  const match = /^([A-Z]{2})_?(\d+)_?([A-Z]\d?)(?:_|$)/.exec(docKey);
  if (match) return `${match[1]}${match[2]}${match[3]}`;
  return docKey;
}

function kindRank(record: Record<string, unknown>, parsed: ParsedPublication): number {
  const kind = recordKind(record);
  if (!kind) return 50;
  if (parsed.kind && kind === parsed.kind.toUpperCase()) return 0;
  const grantedB = /^B/.test(kind);
  const applicationA = /^A/.test(kind);
  if (parsed.country === "US" || parsed.country === "EP") {
    if (grantedB) {
      if (parsed.country === "US") return kind === "B2" ? 10 : kind === "B1" ? 11 : 12;
      return kind === "B1" ? 10 : kind === "B2" ? 11 : 12;
    }
    if (applicationA) return kind === "A1" ? 20 : 21;
    return 30;
  }
  if (parsed.country === "WO") {
    if (kind === "A1") return 10;
    if (kind === "A2") return 11;
    return applicationA ? 12 : 20;
  }
  if (grantedB) return kind === "B2" ? 10 : kind === "B1" ? 11 : 12;
  if (applicationA) return 20;
  return 30;
}

function usedReasonFor(
  parsed: ParsedPublication,
  used: string,
  usedKind: string,
  kinds: string[],
  kind: TextKind,
): string {
  if (parsed.kind && usedKind === parsed.kind.toUpperCase()) {
    return `Full ${kind} text is available for the requested publication ${used} in Lens.org Patent API.`;
  }
  if (parsed.kind) {
    return `Requested kind ${parsed.normalized} was not available in Lens.org Patent API; using ${used}.`;
  }
  const hasGranted = kinds.some((item) => /^B/.test(item));
  const hasApplication = kinds.some((item) => /^A/.test(item));
  if (hasGranted && hasApplication) {
    return `Lens.org Patent API returned multiple kinds for ${parsed.normalized}; using granted publication ${used}.`;
  }
  return `Full ${kind} text is available for ${used} (resolved from ${parsed.normalized}) in Lens.org Patent API.`;
}

// ---------------------------------------------------------------------------
// Cache API helpers
// ---------------------------------------------------------------------------

function defaultCache(): Cache | null {
  try {
    const store = (globalThis as { caches?: { default?: Cache } }).caches;
    return store && store.default ? store.default : null;
  } catch {
    return null;
  }
}

async function cacheMatchJson<T>(cache: Cache | null, key: string): Promise<T | null> {
  if (!cache) return null;
  try {
    const hit = await cache.match(key);
    if (!hit) return null;
    return (await hit.json()) as T;
  } catch {
    return null;
  }
}

async function cachePutJson(cache: Cache | null, key: string, value: unknown, ttlSeconds: number): Promise<void> {
  if (!cache) return;
  try {
    await cache.put(
      key,
      new Response(JSON.stringify(value), {
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": `public, max-age=${Math.max(1, Math.floor(ttlSeconds))}`,
        },
      }),
    );
  } catch {
    // Cache API is an optimisation; never fail a request because of it.
  }
}

// ---------------------------------------------------------------------------
// Envelope and error helpers
// ---------------------------------------------------------------------------

function nowIso(): string {
  return new Date().toISOString();
}

function lensError(
  url: string,
  message: string,
  status: number,
  errorCode: string,
  extra: Partial<Envelope<never>> = {},
): Envelope<never> {
  return {
    data: null,
    source: LENS_SOURCE,
    url,
    fetchedAt: nowIso(),
    error: message,
    status,
    errorCode,
    ...extra,
  };
}

function positiveSeconds(value: number): number {
  return Math.max(1, Math.ceil(value));
}

/** Read Lens rate-limit hints. Never reads or returns the upstream body. */
export function parseLensRetryAfter(headers: Headers): number | undefined {
  const retryAfter = headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return positiveSeconds(seconds);
    const date = Date.parse(retryAfter);
    if (Number.isFinite(date)) return positiveSeconds((date - Date.now()) / 1000);
  }
  const secondsHeader = headers.get("x-rate-limit-retry-after-seconds");
  if (secondsHeader) {
    const seconds = Number(secondsHeader);
    if (Number.isFinite(seconds) && seconds >= 0) return positiveSeconds(seconds);
  }
  const millisHeader = headers.get("x-rate-limit-retry-after-millis");
  if (millisHeader) {
    const millis = Number(millisHeader);
    if (Number.isFinite(millis) && millis >= 0) return positiveSeconds(millis / 1000);
  }
  const resetHeader = headers.get("x-rate-limit-reset-date");
  if (resetHeader) {
    const date = Date.parse(resetHeader);
    if (Number.isFinite(date)) return positiveSeconds((date - Date.now()) / 1000);
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

async function loadLensText(
  kind: TextKind,
  parsed: ParsedPublication,
  env: WorkerEnv,
): Promise<Envelope<FullTextData>> {
  const publicUrl = lensPublicUrl(parsed.normalized);
  const token = typeof env.LENS_API_TOKEN === "string" ? env.LENS_API_TOKEN.trim() : "";
  if (!token) {
    return lensError(publicUrl, "Lens.org Patent API is not configured on the API Worker", 503, "LENS_NOT_CONFIGURED");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(LENS_SEARCH_URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(buildLensSearchBody(parsed)),
      signal: controller.signal,
    });
  } catch {
    // Deliberately generic: never include request details or the token.
    clearTimeout(timer);
    return lensError(publicUrl, "Lens.org Patent API network error", 502, "LENS_NETWORK_ERROR");
  } finally {
    clearTimeout(timer);
  }

  let body = "";
  try {
    body = await response.text();
  } catch {
    body = "";
  }

  if (!response.ok) {
    const upstreamStatus = response.status;
    if (upstreamStatus === 401 || upstreamStatus === 403) {
      return lensError(
        publicUrl,
        `Lens.org Patent API rejected the API token (HTTP ${upstreamStatus})`,
        502,
        "LENS_AUTH_FAILED",
      );
    }
    if (upstreamStatus === 429) {
      const retryAfterSeconds = parseLensRetryAfter(response.headers);
      return lensError(
        publicUrl,
        `Lens.org Patent API rate limit reached${retryAfterSeconds !== undefined ? `; retry after ${retryAfterSeconds}s` : ""}`,
        429,
        "LENS_RATE_LIMITED",
        retryAfterSeconds !== undefined ? { retryAfterSeconds } : {},
      );
    }
    if (upstreamStatus === 404) {
      return lensError(publicUrl, `No Lens.org patent record found for ${parsed.normalized}.`, 404, "LENS_NOT_FOUND");
    }
    // Drain and discard `body`: upstream bodies are never forwarded.
    return lensError(
      publicUrl,
      `Lens.org Patent API returned HTTP ${upstreamStatus}`,
      502,
      "LENS_UPSTREAM_ERROR",
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(body) as unknown;
  } catch {
    return lensError(publicUrl, "Lens.org Patent API returned invalid JSON", 502, "LENS_BAD_RESPONSE");
  }
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    return lensError(publicUrl, "Lens.org Patent API returned an unexpected response", 502, "LENS_BAD_RESPONSE");
  }
  const records = payload.data.filter(isRecord).filter((record) => matchesPublication(record, parsed));
  if (records.length === 0) {
    return lensError(publicUrl, `No Lens.org patent record found for ${parsed.normalized}.`, 404, "LENS_NOT_FOUND");
  }

  const ordered = records
    .map((record, index) => ({ record, index, rank: kindRank(record, parsed) }))
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.index - b.index))
    .map((entry) => entry.record);
  const kinds = records.map(recordKind).filter((item) => item.length > 0);

  for (const record of ordered) {
    const paragraphs = kind === "claims" ? extractLensClaims(record) : extractLensDescription(record);
    if (paragraphs.length === 0) continue;
    const used = lensRecordPublication(record) || parsed.normalized;
    const usedKind = recordKind(record);
    const textValue = paragraphs.join("\n\n");
    const data: FullTextData = {
      requested: parsed.normalized,
      used,
      usedReason: usedReasonFor(parsed, used, usedKind, kinds, kind),
      kind,
      paragraphs,
      text: textValue,
      ...(kind === "claims" ? { claimCount: paragraphs.length } : {}),
    };
    return {
      data,
      source: LENS_SOURCE,
      url: lensPublicUrl(used),
      fetchedAt: nowIso(),
    };
  }

  const first = ordered[0];
  const firstUsed = first ? lensRecordPublication(first) : parsed.normalized;
  return lensError(
    publicUrl,
    `No ${kind} text is available in Lens.org Patent API for ${firstUsed || parsed.normalized}.`,
    404,
    "LENS_NO_FULLTEXT",
  );
}

/** Entry point used by the router. Always resolves to an envelope. */
export async function handleLensRequest(
  kind: TextKind,
  rawPub: string,
  requestUrl: string,
  env: WorkerEnv,
): Promise<Envelope<FullTextData>> {
  const parsed = parsePublication(rawPub);
  if (!parsed) {
    return {
      data: null,
      source: API_SOURCE,
      url: requestUrl,
      fetchedAt: nowIso(),
      error: INVALID_PUBLICATION_MESSAGE,
      status: 400,
      errorCode: "INVALID_PUBLICATION",
    };
  }

  const normalizedPub = parsed.normalized;
  const cache = defaultCache();
  const cacheKey = lensResponseCacheKey(kind, normalizedPub);
  const cached = await cacheMatchJson<Envelope<FullTextData>>(cache, cacheKey);
  if (cached && typeof cached === "object" && typeof cached.fetchedAt === "string" && cached.data) {
    return { ...cached, cached: true };
  }

  const envelope = await loadLensText(kind, parsed, env);
  if (!envelope.error && envelope.data) {
    await cachePutJson(cache, cacheKey, envelope, LENS_CACHE_TTL_SECONDS);
  }
  return envelope;
}
