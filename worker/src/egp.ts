// Thai e-GP procurement awards via the DGA Open Government Data API
// (opend.data.go.th). The API key lives only in the Worker secret
// env.OPEND_API_KEY and is sent as a query parameter to the upstream service.
// It is never placed in an envelope, a cache key or a log line.
//
// Route: GET /api/egp/contracts?q=<ingredient>&years=<comma list>
//
// Upstream rows are normalised to a small contract shape: geometry, location
// and winner tax ids are dropped.

import type { Envelope, WorkerEnv } from "./types";

export const EGP_SOURCE = "Thai e-GP, DGA Open Government Data API (opend.data.go.th)";
export const EGP_PUBLIC_URL = "https://govspending.data.go.th/";
export const EGP_UPSTREAM_URL = "https://opend.data.go.th/govspending/service/egp-contract";
export const EGP_ROWS_PER_YEAR = 100;
export const EGP_CACHE_TTL_SECONDS = 24 * 60 * 60;

const RESPONSE_CACHE_PREFIX = "https://market-window-live-api.internal/egp/contracts/";
const UPSTREAM_TIMEOUT_MS = 20_000;
const MAX_YEARS = 5;
const MIN_FISCAL_YEAR = 2500;
const MAX_FISCAL_YEAR = 2700;
const MAX_QUERY_CHARS = 60;
const MIN_QUERY_CHARS = 2;

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

// Letters (including Thai), combining marks used by Thai vowels and tone
// marks, digits, plain spaces and hyphens only.
const QUERY_PATTERN = /^[\p{L}\p{M}\p{N} -]+$/u;

export const INVALID_QUERY_MESSAGE =
  "Invalid ingredient query. Use 2 to 60 letters, digits, spaces or hyphens.";
export const INVALID_YEARS_MESSAGE =
  "Invalid years. Use one to five four-digit Thai Buddhist fiscal years (2500 to 2700), separated by commas.";

/** Trim, collapse inner spaces and validate an e-GP keyword. */
export function validateEgpQuery(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed.length < MIN_QUERY_CHARS || trimmed.length > MAX_QUERY_CHARS) return null;
  // Reject tabs, newlines and other whitespace before collapsing plain spaces.
  if (!QUERY_PATTERN.test(trimmed)) return null;
  return trimmed.replace(/ +/g, " ");
}

/**
 * Thai Buddhist fiscal year for a date: the fiscal year begins on 1 October
 * and BE = CE + 543. For example 21 Dec 2026 is fiscal year 2569 and
 * 30 Sep 2026 is fiscal year 2568.
 */
export function thaiFiscalYear(date: Date = new Date()): number {
  const ceYear = date.getUTCFullYear();
  // getUTCMonth is 0-based; October is 9.
  const startCeYear = date.getUTCMonth() >= 9 ? ceYear : ceYear - 1;
  return startCeYear + 543;
}

/** Current and previous Thai fiscal years, ascending. */
export function defaultEgpYears(now: Date = new Date()): number[] {
  const current = thaiFiscalYear(now);
  return [current - 1, current];
}

/**
 * Parse the `years` query parameter. Missing or empty gives the current and
 * previous Thai fiscal years. Explicit lists are de-duplicated and sorted.
 */
export function parseEgpYears(raw: string | null | undefined, now: Date = new Date()): number[] | null {
  if (raw === null || raw === undefined) return defaultEgpYears(now);
  const trimmed = raw.trim();
  if (!trimmed) return defaultEgpYears(now);
  const parts = trimmed.split(",").map((part) => part.trim());
  if (parts.length === 0 || parts.length > MAX_YEARS) return null;
  const years: number[] = [];
  for (const part of parts) {
    if (!/^\d{4}$/.test(part)) return null;
    const year = Number(part);
    if (!Number.isInteger(year) || year < MIN_FISCAL_YEAR || year > MAX_FISCAL_YEAR) return null;
    if (!years.includes(year)) years.push(year);
  }
  if (years.length === 0) return null;
  years.sort((a, b) => a - b);
  return years;
}

// ---------------------------------------------------------------------------
// Thai short dates and amounts
// ---------------------------------------------------------------------------

const THAI_MONTHS: Record<string, number> = {
  "ม.ค": 1,
  "มกราคม": 1,
  "ก.พ": 2,
  "กุมภาพันธ์": 2,
  "มี.ค": 3,
  "มีนาคม": 3,
  "เม.ย": 4,
  "เมษายน": 4,
  "พ.ค": 5,
  "พฤษภาคม": 5,
  "มิ.ย": 6,
  "มิถุนายน": 6,
  "ก.ค": 7,
  "กรกฎาคม": 7,
  "ส.ค": 8,
  "สิงหาคม": 8,
  "ก.ย": 9,
  "กันยายน": 9,
  "ต.ค": 10,
  "ตุลาคม": 10,
  "พ.ย": 11,
  "พฤศจิกายน": 11,
  "ธ.ค": 12,
  "ธันวาคม": 12,
};

function monthFromThai(token: string): number | null {
  const key = token.normalize("NFC").trim().replace(/\.+$/g, "").replace(/\s+/g, "");
  return THAI_MONTHS[key] ?? null;
}

function isoDate(ceYear: number, month: number, day: number): string | null {
  if (!Number.isInteger(ceYear) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(ceYear, month - 1, day));
  if (
    date.getUTCFullYear() !== ceYear ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${String(ceYear).padStart(4, "0")}-${mm}-${dd}`;
}

function buddhistToCe(raw: string): number | null {
  if (raw.length === 2) return 2500 + Number(raw) - 543;
  if (raw.length === 4) {
    const year = Number(raw);
    // Four-digit Buddhist years (2400 and above) convert; CE years pass through.
    return year >= 2400 ? year - 543 : year;
  }
  return null;
}

/**
 * Parse a Thai short date such as "20 ส.ค. 67", "28 พ.ค. 68" or a full month
 * name, converting the Buddhist year (2-digit or 4-digit) to CE. Accepts an
 * ISO YYYY-MM-DD date unchanged. Anything else, including "-", gives null.
 */
export function parseThaiDate(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.normalize("NFC").trim();
  if (!text || text === "-") return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) return isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const match = /^(\d{1,2})\s+(\S+)\s+(\d{2}|\d{4})$/.exec(text);
  if (!match) return null;
  const day = Number(match[1]);
  const month = monthFromThai(match[2]);
  if (month === null) return null;
  const ceYear = buddhistToCe(match[3]);
  if (ceYear === null) return null;
  return isoDate(ceYear, month, day);
}

/** Parse an upstream money field, which may be a number, numeric text or "-". */
export function parseThaiAmount(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/,/g, "").trim();
  if (!cleaned || cleaned === "-") return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

// ---------------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------------

export interface EgpWinner {
  name: string;
  contractNo: string;
  contractDate: string | null;
  priceThb: number | null;
  status: string;
}

export interface EgpProject {
  projectId: string;
  projectName: string;
  projectType: string;
  buyer: string;
  buyerSub: string;
  method: string;
  announceDate: string | null;
  transactionDate: string | null;
  budgetThb: number | null;
  referencePriceThb: number | null;
  agreedPriceThb: number | null;
  status: string;
  province: string;
  winners: EgpWinner[];
}

export interface EgpYearSummary {
  year: number;
  /** Upstream total for the year. */
  total: number;
  /** Normalised rows returned for the year. */
  returned: number;
  truncated: boolean;
}

export interface EgpData {
  query: string;
  years: number[];
  projects: EgpProject[];
  byYear: EgpYearSummary[];
  /** Sum of upstream totals across the requested years. */
  total: number;
  /** Number of normalised rows returned. */
  returned: number;
  truncated: boolean;
}

function cleanText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normaliseWinner(value: unknown): EgpWinner | null {
  const row = record(value);
  if (!row) return null;
  const name = cleanText(row.winner_name);
  const contractNo = cleanText(row.contract_no);
  const priceThb = parseThaiAmount(row.price_agree);
  const status = cleanText(row.status);
  if (!name && !contractNo && priceThb === null && !status) return null;
  // winner_tin is deliberately dropped.
  return {
    name,
    contractNo,
    contractDate: parseThaiDate(row.contract_date),
    priceThb,
    status,
  };
}

/**
 * Normalise one upstream e-GP row. Geometry, location coordinates and winner
 * tax ids are dropped. Rows without an id or a project name yield null.
 */
export function normaliseEgpProject(value: unknown): EgpProject | null {
  const row = record(value);
  if (!row) return null;
  const projectId = cleanText(row.project_id);
  const projectName = cleanText(row.project_name);
  if (!projectId && !projectName) return null;
  const contracts = Array.isArray(row.contract) ? row.contract : [];
  const winners: EgpWinner[] = [];
  for (const item of contracts) {
    const winner = normaliseWinner(item);
    if (winner) winners.push(winner);
  }
  return {
    projectId,
    projectName,
    projectType: cleanText(row.project_type_name),
    buyer: cleanText(row.dept_name),
    buyerSub: cleanText(row.dept_sub_name),
    method: cleanText(row.purchase_method_name) || cleanText(row.purchase_method_group_name),
    announceDate: parseThaiDate(row.announce_date),
    transactionDate: parseThaiDate(row.transaction_date),
    budgetThb: parseThaiAmount(row.project_money),
    referencePriceThb: parseThaiAmount(row.price_build),
    agreedPriceThb: parseThaiAmount(row.sum_price_agree),
    status: cleanText(row.project_status),
    province: cleanText(row.province),
    winners,
  };
}

// ---------------------------------------------------------------------------
// Cache API helpers (same pattern as the EPO response cache)
// ---------------------------------------------------------------------------

function defaultCache(): Cache | null {
  try {
    const store = (globalThis as { caches?: { default?: Cache } }).caches;
    return store && store.default ? store.default : null;
  } catch {
    return null;
  }
}

/** Cache key for a keyword and year list. Never contains the API key. */
export function egpResponseCacheKey(query: string, years: readonly number[]): string {
  const keyword = query.trim().toLowerCase();
  return `${RESPONSE_CACHE_PREFIX}${encodeURIComponent(keyword)}/${years.join(",")}`;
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
// Upstream fetch
// ---------------------------------------------------------------------------

function nowIso(): string {
  return new Date().toISOString();
}

function errorEnvelope<T>(
  message: string,
  status: number,
  errorCode: string,
  extra: Partial<Envelope<T>> = {},
): Envelope<T> {
  return {
    data: null,
    source: EGP_SOURCE,
    url: EGP_PUBLIC_URL,
    fetchedAt: nowIso(),
    error: message,
    status,
    errorCode,
    ...extra,
  };
}

/** Upstream URL for one fiscal year. The key is a required query parameter. */
export function egpUpstreamUrl(year: number, keyword: string, apiKey: string): string {
  const params = new URLSearchParams();
  params.set("api-key", apiKey);
  params.set("year", String(year));
  params.set("keyword", keyword);
  params.set("offset", "0");
  params.set("limit", String(EGP_ROWS_PER_YEAR));
  return `${EGP_UPSTREAM_URL}?${params.toString()}`;
}

function retryAfterSeconds(headers: Headers): number | undefined {
  const raw = headers.get("retry-after");
  if (!raw) return undefined;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.max(1, Math.ceil(seconds));
  const date = Date.parse(raw);
  if (Number.isFinite(date)) return Math.max(1, Math.ceil((date - Date.now()) / 1000));
  return undefined;
}

type YearResult =
  | { ok: true; year: number; summary: EgpYearSummary; projects: EgpProject[] }
  | { ok: false; envelope: Envelope<never> };

function badResponse(message: string, errorCode = "EGP_BAD_RESPONSE"): YearResult {
  return { ok: false, envelope: errorEnvelope(message, 502, errorCode) };
}

async function fetchYear(year: number, keyword: string, apiKey: string): Promise<YearResult> {
  const url = egpUpstreamUrl(year, keyword, apiKey);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
  } catch {
    // Deliberately drop the error detail: it could include the request URL.
    return { ok: false, envelope: errorEnvelope("e-GP upstream network error", 502, "EGP_NETWORK_ERROR") };
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    // Drain and discard the upstream body: it may echo request parameters.
    try {
      await response.text();
    } catch {
      // ignore body read failure
    }
    const upstreamStatus = response.status;
    if (upstreamStatus === 429) {
      const wait = retryAfterSeconds(response.headers);
      return {
        ok: false,
        envelope: errorEnvelope(
          "e-GP upstream rate limit reached (HTTP 429)",
          429,
          "EGP_RATE_LIMITED",
          wait !== undefined ? { retryAfterSeconds: wait } : {},
        ),
      };
    }
    const safeStatus = upstreamStatus >= 400 && upstreamStatus <= 599 ? upstreamStatus : 502;
    return {
      ok: false,
      envelope: errorEnvelope(`e-GP upstream returned HTTP ${upstreamStatus || "error"}`, safeStatus, "EGP_UPSTREAM_ERROR"),
    };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return badResponse("e-GP upstream returned invalid JSON");
  }
  const body = record(payload);
  if (!body) return badResponse("e-GP upstream returned an unexpected response");
  if (body.success === false) {
    // Never forward the upstream message: it may echo the request.
    return badResponse("e-GP upstream rejected the request");
  }
  if (!Array.isArray(body.data)) return badResponse("e-GP upstream response has no data list");

  const rawTotal = Number(body.total);
  const upstreamTotal = Number.isFinite(rawTotal) && rawTotal >= 0 ? Math.floor(rawTotal) : body.data.length;
  const rows = body.data.slice(0, EGP_ROWS_PER_YEAR);
  const projects: EgpProject[] = [];
  for (const row of rows) {
    const project = normaliseEgpProject(row);
    if (project) projects.push(project);
  }
  const total = Math.max(upstreamTotal, projects.length);
  const summary: EgpYearSummary = {
    year,
    total,
    returned: projects.length,
    truncated: total > projects.length,
  };
  return { ok: true, year, summary, projects };
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

/** Entry point used by the router. Always resolves to an envelope. */
export async function handleEgpContractsRequest(requestUrl: string, env: WorkerEnv): Promise<Envelope<EgpData>> {
  let url: URL;
  try {
    url = new URL(requestUrl);
  } catch {
    return errorEnvelope("Invalid request URL", 400, "INVALID_REQUEST");
  }

  const query = validateEgpQuery(url.searchParams.get("q"));
  if (!query) return errorEnvelope(INVALID_QUERY_MESSAGE, 400, "INVALID_QUERY");

  const years = parseEgpYears(url.searchParams.get("years"));
  if (!years) return errorEnvelope(INVALID_YEARS_MESSAGE, 400, "INVALID_YEARS");

  const apiKey = typeof env.OPEND_API_KEY === "string" ? env.OPEND_API_KEY.trim() : "";
  if (!apiKey) return errorEnvelope("e-GP service not configured", 503, "EGP_NOT_CONFIGURED");

  const cache = defaultCache();
  const cacheKey = egpResponseCacheKey(query, years);
  const cached = await cacheMatchJson<Envelope<EgpData>>(cache, cacheKey);
  if (cached && typeof cached === "object" && typeof cached.fetchedAt === "string" && cached.data) {
    return { ...cached, cached: true };
  }

  const results = await Promise.all(years.map((year) => fetchYear(year, query, apiKey)));
  const failure = results.find((result): result is Extract<YearResult, { ok: false }> => !result.ok);
  if (failure) return failure.envelope;

  const byYear: EgpYearSummary[] = [];
  const projects: EgpProject[] = [];
  for (const result of results) {
    if (!result.ok) continue;
    byYear.push(result.summary);
    projects.push(...result.projects);
  }
  const total = byYear.reduce((sum, item) => sum + item.total, 0);
  const truncated = byYear.some((item) => item.truncated);
  const data: EgpData = {
    query,
    years,
    projects,
    byYear,
    total,
    returned: projects.length,
    truncated,
  };
  const envelope: Envelope<EgpData> = {
    data,
    source: EGP_SOURCE,
    url: EGP_PUBLIC_URL,
    fetchedAt: nowIso(),
    total,
    ...(truncated ? { truncated: true } : {}),
  };
  await cachePutJson(cache, cacheKey, envelope, EGP_CACHE_TTL_SECONDS);
  return envelope;
}
