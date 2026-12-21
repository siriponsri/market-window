// EPO Open Patent Services (OPS v3.2) client for the Market Window Worker.
//
// Endpoints (see worker/README.md for documentation links):
//   POST https://ops.epo.org/3.2/auth/accesstoken
//   GET  https://ops.epo.org/3.2/rest-services/family/publication/docdb/{CC}.{number}.{kind}
//   GET  https://ops.epo.org/3.2/rest-services/published-data/publication/docdb/{CC}.{number}.{kind}/fulltext
//   GET  .../published-data/publication/docdb/{CC}.{number}.{kind}/claims
//   GET  .../published-data/publication/docdb/{CC}.{number}.{kind}/description
//
// Consumer key/secret live only in Worker secrets (env.EPO_OPS_KEY,
// env.EPO_OPS_SECRET). Tokens are cached in module scope and in the Cache API
// and are never logged or returned. Output is always an Envelope.

import {
  childElements,
  cleanText,
  findAll,
  findFirst,
  parseXml,
  rawText,
  type XmlNode,
} from "./xml";
import type { Envelope, FamilyData, FamilyMember, FullTextData, WorkerEnv } from "./types";

export const OPS_ORIGIN = "https://ops.epo.org";
export const OPS_BASE = `${OPS_ORIGIN}/3.2`;
export const OPS_TOKEN_URL = `${OPS_BASE}/auth/accesstoken`;
export const OPS_REST_BASE = `${OPS_BASE}/rest-services`;
export const OPS_SOURCE = "EPO Open Patent Services (OPS v3.2)";

export const RESPONSE_CACHE_TTL_SECONDS = 24 * 60 * 60;
const TOKEN_CACHE_URL = "https://market-window-live-api.internal/epo/token";
const RESPONSE_CACHE_PREFIX = "https://market-window-live-api.internal/epo/response/";
const TOKEN_SKEW_MS = 60_000;
const DEFAULT_TOKEN_LIFETIME_SECONDS = 20 * 60;
const UPSTREAM_TIMEOUT_MS = 20_000;
const MAX_PLAIN_ERROR_CHARS = 300;

export type EpoRoute = "family" | "claims" | "description";
export type TextKind = "claims" | "description";

// ---------------------------------------------------------------------------
// Publication number validation
// ---------------------------------------------------------------------------

export interface ParsedPublication {
  /** Normalised input without spaces, dots or commas (kind optional). */
  normalized: string;
  country: string;
  number: string;
  kind: string | null;
  /** Publication strings to try, in order (kind is always resolved). */
  candidates: string[];
}

const PUB_PATTERN = /^([A-Z]{2})(\d{4,12})([A-Z]\d?)?$/;

/**
 * Strictly normalise and validate a publication number.
 * Accepts spaces, dots and commas as separators (e.g. "US 8,617,595",
 * "EP 2821418 B1") and upper/lower case. Anything else is rejected.
 */
export function parsePublication(raw: string): ParsedPublication | null {
  if (typeof raw !== "string") return null;
  if (raw.length > 60) return null;
  const normalized = raw.toUpperCase().replace(/[\s.,]/g, "");
  if (normalized.length > 24) return null;
  const match = PUB_PATTERN.exec(normalized);
  if (!match) return null;
  const country = match[1];
  const number = match[2];
  const kind = match[3] ?? null;
  let candidates: string[];
  if (kind) {
    candidates = [`${country}${number}${kind}`];
  } else if (country === "US") {
    // Orange Book patent numbers omit kind: try the granted B2 text then B1.
    candidates = [`${country}${number}B2`, `${country}${number}B1`];
  } else if (country === "EP") {
    candidates = [`${country}${number}A1`, `${country}${number}B1`];
  } else if (country === "WO") {
    candidates = [`${country}${number}A1`, `${country}${number}A2`];
  } else {
    candidates = [`${country}${number}B2`, `${country}${number}B1`];
  }
  return { normalized, country, number, kind, candidates };
}

function docdbId(pub: string): string {
  const parsed = parsePublication(pub);
  if (!parsed || !parsed.kind) return pub;
  return `${parsed.country}.${parsed.number}.${parsed.kind}`;
}

export function opsFamilyUrl(pub: string): string {
  return `${OPS_REST_BASE}/family/publication/docdb/${docdbId(pub)}`;
}

export function opsFulltextUrl(pub: string): string {
  return `${OPS_REST_BASE}/published-data/publication/docdb/${docdbId(pub)}/fulltext`;
}

export function opsClaimsUrl(pub: string): string {
  return `${OPS_REST_BASE}/published-data/publication/docdb/${docdbId(pub)}/claims`;
}

export function opsDescriptionUrl(pub: string): string {
  return `${OPS_REST_BASE}/published-data/publication/docdb/${docdbId(pub)}/description`;
}

function constituentUrl(pub: string, kind: TextKind): string {
  return kind === "claims" ? opsClaimsUrl(pub) : opsDescriptionUrl(pub);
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

export function responseCacheKey(route: EpoRoute, normalizedPub: string): string {
  return `${RESPONSE_CACHE_PREFIX}${route}/${encodeURIComponent(normalizedPub)}`;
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

async function cacheDelete(cache: Cache | null, key: string): Promise<void> {
  if (!cache) return;
  try {
    await cache.delete(key);
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Envelope helpers
// ---------------------------------------------------------------------------

function nowIso(): string {
  return new Date().toISOString();
}

function errorEnvelope(
  url: string,
  message: string,
  status: number,
  errorCode: string,
  extra: Partial<Envelope<never>> = {},
): Envelope<never> {
  return {
    data: null,
    source: OPS_SOURCE,
    url,
    fetchedAt: nowIso(),
    error: message,
    status,
    errorCode,
    ...extra,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// ---------------------------------------------------------------------------
// OPS error and throttling parsing
// ---------------------------------------------------------------------------

export interface OpsErrorDetail {
  message: string;
  code?: string;
}

export function parseOpsError(body: string): OpsErrorDetail {
  const root = parseXml(body);
  if (root) {
    const err = findFirst(root, "error");
    if (err) {
      const messageNode = findFirst(err, "message");
      const codeNode = findFirst(err, "code") ?? findFirst(err, "reason");
      const message = cleanText(messageNode ?? err);
      const code = cleanText(codeNode);
      if (message || code) {
        return { message: message || "EPO OPS error", ...(code ? { code } : {}) };
      }
    }
  }
  const plain = body.replace(/\s+/g, " ").trim().slice(0, MAX_PLAIN_ERROR_CHARS);
  return { message: plain };
}

function headerRetryAfterSeconds(headers: Headers): number | undefined {
  const raw = headers.get("retry-after");
  if (raw) {
    const seconds = Number(raw);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.max(1, Math.ceil(seconds));
    const date = Date.parse(raw);
    if (Number.isFinite(date)) return Math.max(1, Math.ceil((date - Date.now()) / 1000));
  }
  const throttle = headers.get("x-throttling-control") ?? "";
  const match = /retry[-\s]?after\s*[=:]\s*(\d+)/i.exec(throttle);
  if (match) {
    const seconds = Number(match[1]);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.max(1, Math.ceil(seconds));
  }
  return undefined;
}

function isThrottleResponse(status: number, headers: Headers, body: string): boolean {
  if (status === 429) return true;
  if (status !== 403) return false;
  const message = body.toLowerCase();
  if (/throttl|quota|rate[-\s]?limit|too many requests|exceeded|limit reached/.test(message)) return true;
  const throttle = headers.get("x-throttling-control") ?? "";
  if (/red|yellow|exceed|quota|limit/i.test(throttle)) return true;
  const quotaUsed = headers.get("x-individualquotaperhour-used");
  return quotaUsed !== null && /exceed|limit/i.test(message);
}

// ---------------------------------------------------------------------------
// Token cache (module scope + Cache API)
// ---------------------------------------------------------------------------

interface TokenEntry {
  token: string;
  expiresAt: number;
}

let memoryToken: TokenEntry | null = null;

/** Clear module-scope token state (tests only). */
export function resetEpoStateForTests(): void {
  memoryToken = null;
}

type TokenResult = { ok: true; token: string } | { ok: false; envelope: Envelope<never> };

function tokenFailure(message: string, status: number, errorCode: string): TokenResult {
  return { ok: false, envelope: errorEnvelope(OPS_TOKEN_URL, message, status, errorCode) };
}

function validToken(entry: TokenEntry | null | undefined): entry is TokenEntry {
  return !!entry && typeof entry.token === "string" && entry.token.length > 0 && entry.expiresAt - TOKEN_SKEW_MS > Date.now();
}

async function getAccessToken(env: WorkerEnv, forceRefresh = false): Promise<TokenResult> {
  const key = env.EPO_OPS_KEY ?? "";
  const secret = env.EPO_OPS_SECRET ?? "";
  if (!key || !secret) {
    return tokenFailure("EPO OPS credentials are not configured on the API Worker", 503, "EPO_NOT_CONFIGURED");
  }

  const cache = defaultCache();
  if (forceRefresh) {
    memoryToken = null;
    await cacheDelete(cache, TOKEN_CACHE_URL);
  } else {
    if (validToken(memoryToken)) return { ok: true, token: memoryToken.token };
    const cached = await cacheMatchJson<TokenEntry>(cache, TOKEN_CACHE_URL);
    if (validToken(cached)) {
      memoryToken = cached;
      return { ok: true, token: cached.token };
    }
  }

  let basic: string;
  try {
    basic = btoa(`${key}:${secret}`);
  } catch {
    return tokenFailure("EPO OPS credentials are not valid Basic auth characters", 500, "EPO_AUTH_FAILED");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(OPS_TOKEN_URL, {
      method: "POST",
      headers: {
        authorization: `Basic ${basic}`,
        "content-type": "application/x-www-form-urlencoded",
        accept: "application/json",
      },
      body: "grant_type=client_credentials",
      signal: controller.signal,
    });
  } catch (error) {
    return tokenFailure(`Network error contacting EPO OPS token service: ${errorMessage(error)}`, 502, "EPO_NETWORK_ERROR");
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = "";
    try {
      const text = await response.text();
      const parsed = parseOpsError(text);
      detail = parsed.message;
    } catch {
      // ignore body read failure
    }
    return tokenFailure(
      `EPO OPS authentication failed with HTTP ${response.status}${detail ? `: ${detail}` : ""}`,
      response.status === 401 || response.status === 403 ? 502 : response.status,
      "EPO_AUTH_FAILED",
    );
  }

  let payload: { access_token?: unknown; expires_in?: unknown };
  try {
    payload = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
  } catch (error) {
    return tokenFailure(`Invalid EPO OPS token response: ${errorMessage(error)}`, 502, "EPO_AUTH_FAILED");
  }
  const token = typeof payload.access_token === "string" ? payload.access_token : "";
  if (!token) return tokenFailure("EPO OPS token response did not include an access token", 502, "EPO_AUTH_FAILED");
  const rawExpires = Number(payload.expires_in);
  const lifetime = Number.isFinite(rawExpires) && rawExpires > 0 ? rawExpires : DEFAULT_TOKEN_LIFETIME_SECONDS;
  const entry: TokenEntry = { token, expiresAt: Date.now() + lifetime * 1000 };
  memoryToken = entry;
  await cachePutJson(cache, TOKEN_CACHE_URL, entry, lifetime);
  return { ok: true, token: entry.token };
}

// ---------------------------------------------------------------------------
// Authenticated OPS GET with single 401 refresh and throttling handling
// ---------------------------------------------------------------------------

type OpsResult =
  | { ok: true; status: number; headers: Headers; body: string }
  | { ok: false; status: number; throttled: boolean; envelope: Envelope<never> };

function makeOpsFailure(
  url: string,
  status: number,
  headers: Headers,
  body: string,
  throttled: boolean,
): OpsResult {
  const throttleHeader = headers.get("x-throttling-control");
  const quotaHeader = headers.get("x-individualquotaperhour-used");
  const meta: Partial<Envelope<never>> = {
    ...(throttleHeader ? { epoThrottling: throttleHeader } : {}),
    ...(quotaHeader ? { epoQuotaUsed: quotaHeader } : {}),
  };
  if (throttled) {
    const retryAfterSeconds = headerRetryAfterSeconds(headers);
    const detail = parseOpsError(body).message;
    return {
      ok: false,
      status,
      throttled: true,
      envelope: errorEnvelope(
        url,
        `EPO OPS rate limit reached${retryAfterSeconds !== undefined ? `; retry after ${retryAfterSeconds}s` : ""}${detail ? ` (${detail})` : ""}`,
        429,
        "EPO_RATE_LIMITED",
        { ...meta, ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}) },
      ),
    };
  }
  const detail = parseOpsError(body);
  const code =
    status === 404
      ? "EPO_NOT_FOUND"
      : status === 400
        ? "EPO_BAD_REQUEST"
        : status === 401 || status === 403
          ? "EPO_AUTH_FAILED"
          : "EPO_HTTP_ERROR";
  return {
    ok: false,
    status,
    throttled: false,
    envelope: errorEnvelope(
      url,
      `EPO OPS HTTP ${status}${detail.message ? `: ${detail.message}` : ""}`,
      status === 401 ? 502 : status,
      code,
      meta,
    ),
  };
}

async function opsGet(url: string, accept: string, env: WorkerEnv): Promise<OpsResult> {
  let tokenResult = await getAccessToken(env, false);
  if (!tokenResult.ok) return { ok: false, status: 502, throttled: false, envelope: tokenResult.envelope };

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = tokenResult.token;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(url, {
        method: "GET",
        headers: { authorization: `Bearer ${token}`, accept },
        signal: controller.signal,
      });
    } catch (error) {
      clearTimeout(timer);
      return {
        ok: false,
        status: 0,
        throttled: false,
        envelope: errorEnvelope(url, `Network error contacting EPO OPS: ${errorMessage(error)}`, 502, "EPO_NETWORK_ERROR"),
      };
    }
    clearTimeout(timer);

    let body = "";
    try {
      body = await response.text();
    } catch {
      body = "";
    }

    if (response.status === 401 && attempt === 0) {
      // Refresh once: an expired or revoked token is retried with a new one.
      tokenResult = await getAccessToken(env, true);
      if (!tokenResult.ok) return { ok: false, status: 401, throttled: false, envelope: tokenResult.envelope };
      continue;
    }

    if (response.status === 401) {
      return {
        ok: false,
        status: 401,
        throttled: false,
        envelope: errorEnvelope(url, "EPO OPS rejected the access token after refresh", 502, "EPO_AUTH_FAILED", {
          ...(response.headers.get("x-throttling-control")
            ? { epoThrottling: response.headers.get("x-throttling-control") as string }
            : {}),
        }),
      };
    }

    if (!response.ok) {
      const throttled = isThrottleResponse(response.status, response.headers, body);
      return makeOpsFailure(url, response.status, response.headers, body, throttled);
    }

    return { ok: true, status: response.status, headers: response.headers, body };
  }

  return {
    ok: false,
    status: 502,
    throttled: false,
    envelope: errorEnvelope(url, "EPO OPS request failed after token refresh", 502, "EPO_AUTH_FAILED"),
  };
}

// ---------------------------------------------------------------------------
// OPS XML parsing
// ---------------------------------------------------------------------------

function formatOpsDate(value: string): string | null {
  const digits = value.replace(/[^0-9]/g, "");
  if (digits.length !== 8) return null;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

function documentTitle(member: XmlNode): string | null {
  const titles = findAll(member, "invention-title");
  if (titles.length === 0) return null;
  const english = titles.find((title) => (title.attrs.lang ?? "").toLowerCase() === "en");
  const chosen = english ?? titles[0];
  const text = cleanText(chosen);
  return text || null;
}

export function parseFamilyXml(xml: string): FamilyMember[] {
  const root = parseXml(xml);
  if (!root) return [];
  const members: FamilyMember[] = [];
  const seen = new Set<string>();
  for (const member of findAll(root, "family-member")) {
    const pubRef = findFirst(member, "publication-reference");
    const docIds = pubRef ? findAll(pubRef, "document-id") : [];
    const docdb = docIds.find((id) => (id.attrs["document-id-type"] ?? "").toLowerCase() === "docdb");
    let country = "";
    let number = "";
    let kind = "";
    let date = "";
    if (docdb) {
      country = cleanText(findFirst(docdb, "country")).toUpperCase();
      number = cleanText(findFirst(docdb, "doc-number")).replace(/\s+/g, "");
      kind = cleanText(findFirst(docdb, "kind")).toUpperCase();
      date = cleanText(findFirst(docdb, "date"));
    } else {
      const epodoc = docIds.find((id) => (id.attrs["document-id-type"] ?? "").toLowerCase() === "epodoc") ?? docIds[0];
      if (!epodoc) continue;
      const rawNumber = cleanText(findFirst(epodoc, "doc-number")).replace(/[\s.,]/g, "").toUpperCase();
      const match = /^([A-Z]{2})(\d{4,12})([A-Z]\d?)?$/.exec(rawNumber);
      if (!match) continue;
      country = match[1];
      number = match[2];
      kind = match[3] ?? "";
      date = cleanText(findFirst(epodoc, "date"));
    }
    if (!/^[A-Z]{2}$/.test(country) || !/^\d{4,12}$/.test(number)) continue;
    const key = `${country}|${number}|${kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    members.push({
      country,
      number,
      kind,
      publicationDate: formatOpsDate(date),
      title: documentTitle(member),
    });
  }
  return members;
}

export interface ConstituentAvailability {
  claims: boolean;
  description: boolean;
}

/** Read the /fulltext inquiry result (document-instance entries) for availability. */
export function parseFulltextAvailability(xml: string): ConstituentAvailability {
  const root = parseXml(xml);
  const availability: ConstituentAvailability = { claims: false, description: false };
  if (!root) return availability;
  for (const instance of findAll(root, "document-instance")) {
    const marker = `${instance.attrs.desc ?? ""} ${instance.attrs.link ?? ""}`.toLowerCase();
    if (/claim/.test(marker)) availability.claims = true;
    if (/descri/.test(marker) || /full/.test(instance.attrs.desc ?? "")) availability.description = true;
  }
  return availability;
}

export function parseClaimsXml(xml: string): string[] {
  const root = parseXml(xml);
  if (!root) return [];
  const claims = findAll(root, "claim");
  const paragraphs: string[] = [];
  for (const claim of claims) {
    // Top-level claim-text children hold the full claim (nested ones are indented sub-paragraphs).
    let texts = childElements(claim, "claim-text");
    if (texts.length === 0) texts = findAll(claim, "claim-text");
    let body = texts
      .map((node) => cleanText(node))
      .filter((text) => text.length > 0)
      .join(" ");
    if (!body) body = cleanText(claim);
    if (!body) continue;
    const num = (claim.attrs.num ?? "").trim();
    const alreadyNumbered = /^\(?\d+[.)\]:]/.test(body);
    const hasNumberInsideFirstText = /^\s*\(?\d+[.)\]:]/.test(rawText(texts[0]) || "");
    if (num && !alreadyNumbered && !hasNumberInsideFirstText) body = `${num}. ${body}`;
    paragraphs.push(body);
  }
  if (paragraphs.length > 0) return paragraphs;

  const claimTexts = findAll(root, "claim-text")
    .map((node) => cleanText(node))
    .filter((text) => text.length > 0);
  if (claimTexts.length > 0) return claimTexts;
  return findAll(root, "p")
    .map((node) => cleanText(node))
    .filter((text) => text.length > 0);
}

export function parseDescriptionXml(xml: string): string[] {
  const root = parseXml(xml);
  if (!root) return [];
  const description = findFirst(root, "description") ?? root;
  const paragraphs = findAll(description, "p")
    .map((node) => cleanText(node))
    .filter((text) => text.length > 0);
  if (paragraphs.length > 0) return paragraphs;
  const whole = rawText(description)
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n+/)
    .map((text) => text.replace(/\s+/g, " ").trim())
    .filter((text) => text.length > 0);
  return whole;
}

export function parseConstituentXml(kind: TextKind, xml: string): string[] {
  return kind === "claims" ? parseClaimsXml(xml) : parseDescriptionXml(xml);
}

// ---------------------------------------------------------------------------
// Full text retrieval with family fallback
// ---------------------------------------------------------------------------

type AttemptResult =
  | { status: "ok"; paragraphs: string[]; urls: string[] }
  | { status: "unavailable"; urls: string[] }
  | { status: "error"; envelope: Envelope<never>; urls: string[] };

async function tryFullText(pub: string, kind: TextKind, env: WorkerEnv): Promise<AttemptResult> {
  const inquiryUrl = opsFulltextUrl(pub);
  const textUrl = constituentUrl(pub, kind);
  const urls = [inquiryUrl];

  const inquiry = await opsGet(inquiryUrl, "application/fulltext+xml", env);
  if (!inquiry.ok) {
    if (inquiry.throttled || inquiry.envelope.errorCode === "EPO_RATE_LIMITED") return { status: "error", envelope: inquiry.envelope, urls };
    if (inquiry.envelope.errorCode === "EPO_NOT_CONFIGURED" || inquiry.envelope.errorCode === "EPO_NETWORK_ERROR") {
      return { status: "error", envelope: inquiry.envelope, urls };
    }
    if (inquiry.status === 404 || inquiry.status === 400) return { status: "unavailable", urls };
    return { status: "error", envelope: inquiry.envelope, urls };
  }

  const availability = parseFulltextAvailability(inquiry.body);
  if (!availability[kind]) return { status: "unavailable", urls };

  urls.push(textUrl);
  const result = await opsGet(textUrl, "application/fulltext+xml", env);
  if (!result.ok) {
    if (result.throttled) return { status: "error", envelope: result.envelope, urls };
    if (result.status === 404 || result.status === 400) return { status: "unavailable", urls };
    return { status: "error", envelope: result.envelope, urls };
  }

  const paragraphs = parseConstituentXml(kind, result.body);
  if (paragraphs.length === 0) {
    const root = parseXml(result.body);
    const err = root ? findFirst(root, "error") : null;
    if (err) {
      const detail = parseOpsError(result.body);
      return {
        status: "error",
        envelope: errorEnvelope(
          textUrl,
          `EPO OPS returned an error instead of ${kind} text${detail.message ? `: ${detail.message}` : ""}`,
          502,
          "EPO_BAD_RESPONSE",
        ),
        urls,
      };
    }
    return { status: "unavailable", urls };
  }
  return { status: "ok", paragraphs, urls };
}

function fallbackRank(member: FamilyMember): number {
  if (member.country === "EP") {
    if (/^B/.test(member.kind)) return 0;
    if (/^A/.test(member.kind)) return 1;
    return -1;
  }
  if (member.country === "WO") return 2;
  return -1;
}

function fallbackLabel(member: FamilyMember): string {
  if (member.country === "EP" && /^B/.test(member.kind)) return "EP B (granted)";
  if (member.country === "EP") return "EP A (application)";
  return "WO (PCT)";
}

export function rankFamilyFallbacks(members: FamilyMember[], alreadyTried: Set<string> = new Set()): FamilyMember[] {
  return members
    .map((member, index) => ({ member, index, rank: fallbackRank(member) }))
    .filter((entry) => entry.rank >= 0)
    .filter((entry) => !alreadyTried.has(`${entry.member.country}${entry.member.number}${entry.member.kind}`))
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.index - b.index))
    .map((entry) => entry.member);
}

function memberPublication(member: FamilyMember): string {
  return `${member.country}${member.number}${member.kind}`;
}

// ---------------------------------------------------------------------------
// Route handlers
// ---------------------------------------------------------------------------

export const INVALID_PUBLICATION_MESSAGE =
  "Invalid publication number. Use a two-letter country code, 4-12 digits and an optional kind, e.g. EP2821418B1 or US8617595.";

async function withResponseCache<T extends FamilyData | FullTextData>(
  route: EpoRoute,
  normalizedPub: string,
  loader: () => Promise<Envelope<T>>,
): Promise<Envelope<T>> {
  const cache = defaultCache();
  const key = responseCacheKey(route, normalizedPub);
  const cached = await cacheMatchJson<Envelope<T>>(cache, key);
  if (cached && typeof cached === "object" && "fetchedAt" in cached) {
    return { ...cached, cached: true };
  }
  const envelope = await loader();
  if (!envelope.error && envelope.data) {
    await cachePutJson(cache, key, envelope, RESPONSE_CACHE_TTL_SECONDS);
  }
  return envelope;
}

export async function getFamily(normalizedPub: string, requestUrl: string, env: WorkerEnv): Promise<Envelope<FamilyData>> {
  return withResponseCache("family", normalizedPub, async () => {
    const familyUrl = opsFamilyUrl(normalizedPub);
    const result = await opsGet(familyUrl, "application/xml", env);
    if (!result.ok) {
      return { ...result.envelope, data: null, url: result.envelope.errorCode === "EPO_NOT_CONFIGURED" ? requestUrl : familyUrl };
    }
    const root = parseXml(result.body);
    const errorNode = root ? findFirst(root, "error") : null;
    if (errorNode) {
      const detail = parseOpsError(result.body);
      return {
        data: null,
        source: OPS_SOURCE,
        url: familyUrl,
        fetchedAt: nowIso(),
        error: `EPO OPS family lookup failed: ${detail.message}`,
        status: 404,
        errorCode: "EPO_FAMILY_NOT_FOUND",
      };
    }
    const members = parseFamilyXml(result.body);
    const data: FamilyData = { requested: normalizedPub, members };
    return {
      data,
      source: OPS_SOURCE,
      url: familyUrl,
      fetchedAt: nowIso(),
      urls: [familyUrl],
    };
  });
}

async function getFullText(
  kind: TextKind,
  normalizedPub: string,
  requestUrl: string,
  env: WorkerEnv,
): Promise<Envelope<FullTextData>> {
  return withResponseCache(kind, normalizedPub, async () => {
    const parsed = parsePublication(normalizedPub);
    const candidates = parsed?.candidates ?? [normalizedPub];
    const primaryUrl = constituentUrl(candidates[0], kind);
    const allUrls: string[] = [];
    const tried: string[] = [];

    for (const candidate of candidates) {
      tried.push(candidate);
      const attempt = await tryFullText(candidate, kind, env);
      allUrls.push(...attempt.urls);
      if (attempt.status === "ok") {
        const text = attempt.paragraphs.join("\n\n");
        const data: FullTextData = {
          requested: normalizedPub,
          used: candidate,
          usedReason: `Full ${kind} text is available for the requested publication ${candidate}.`,
          kind,
          paragraphs: attempt.paragraphs,
          text,
          ...(kind === "claims" ? { claimCount: attempt.paragraphs.length } : {}),
        };
        return {
          data,
          source: OPS_SOURCE,
          url: primaryUrl,
          fetchedAt: nowIso(),
          urls: allUrls,
        };
      }
      if (attempt.status === "error") {
        return { ...attempt.envelope, data: null, url: primaryUrl, urls: allUrls };
      }
    }

    // No full text on the requested publication: consult its simple family.
    const familyUrl = opsFamilyUrl(candidates[0]);
    allUrls.push(familyUrl);
    const familyResult = await opsGet(familyUrl, "application/xml", env);
    if (!familyResult.ok) {
      if (familyResult.envelope.errorCode === "EPO_RATE_LIMITED" || familyResult.envelope.errorCode === "EPO_NOT_CONFIGURED") {
        return { ...familyResult.envelope, data: null, url: primaryUrl, urls: allUrls };
      }
      return {
        data: null,
        source: OPS_SOURCE,
        url: primaryUrl,
        fetchedAt: nowIso(),
        error: `No ${kind} full text available for ${normalizedPub}, and the EPO OPS family lookup failed: ${familyResult.envelope.error ?? `HTTP ${familyResult.status}`}`,
        status: 404,
        errorCode: "EPO_NO_FULLTEXT",
        urls: allUrls,
      };
    }

    const members = parseFamilyXml(familyResult.body);
    const triedSet = new Set(tried);
    const fallbacks = rankFamilyFallbacks(members, triedSet);
    const requestedTried = tried.join(", ");

    for (const member of fallbacks) {
      const candidate = memberPublication(member);
      triedSet.add(candidate);
      tried.push(candidate);
      const attempt = await tryFullText(candidate, kind, env);
      allUrls.push(...attempt.urls);
      if (attempt.status === "ok") {
        const text = attempt.paragraphs.join("\n\n");
        const label = fallbackLabel(member);
        const data: FullTextData = {
          requested: normalizedPub,
          used: candidate,
          usedReason: `${normalizedPub} (tried ${requestedTried}) has no ${kind} full text in EPO OPS; using ${label} family member ${candidate}.`,
          kind,
          paragraphs: attempt.paragraphs,
          text,
          ...(kind === "claims" ? { claimCount: attempt.paragraphs.length } : {}),
        };
        return {
          data,
          source: OPS_SOURCE,
          url: primaryUrl,
          fetchedAt: nowIso(),
          urls: allUrls,
        };
      }
      if (attempt.status === "error") {
        return { ...attempt.envelope, data: null, url: primaryUrl, urls: allUrls };
      }
    }

    return {
      data: null,
      source: OPS_SOURCE,
      url: primaryUrl,
      fetchedAt: nowIso(),
      error: `No ${kind} full text is available in EPO OPS for ${normalizedPub} or its EP B, EP A or WO family members.`,
      status: 404,
      errorCode: "EPO_NO_FULLTEXT",
      urls: allUrls,
    };
  });
}

/** Entry point used by the router. Always resolves to an envelope. */
export async function handleEpoRequest(
  route: EpoRoute,
  rawPub: string,
  requestUrl: string,
  env: WorkerEnv,
): Promise<Envelope<FamilyData | FullTextData>> {
  const parsed = parsePublication(rawPub);
  if (!parsed) {
    return {
      data: null,
      source: "Market Window API",
      url: requestUrl,
      fetchedAt: nowIso(),
      error: INVALID_PUBLICATION_MESSAGE,
      status: 400,
      errorCode: "INVALID_PUBLICATION",
    };
  }

  if (route === "family") {
    return getFamily(parsed.normalized, requestUrl, env) as Promise<Envelope<FamilyData | FullTextData>>;
  }
  return getFullText(route, parsed.normalized, requestUrl, env) as Promise<Envelope<FamilyData | FullTextData>>;
}
