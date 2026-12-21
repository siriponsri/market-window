// Thai MOPH median drug prices (announcement dated 16 Nov 2026), bundled as a static JSON
// file under app/public/thai. The file is produced by tools/thai/convert_median_prices.py and
// loaded through the shared fetcher envelope. Matching always returns ranked candidates and
// never picks a single row silently: the user confirms the product in the dossier.

import { fetchJson } from "./fetcher";
import type { Envelope } from "./types";

export const THAI_PRICE_SOURCE = "Thai MOPH median drug prices (16 Nov 2026)";
export const THAI_PRICE_PATH = "thai/median-prices-20261116.json";
export const THAI_PRICE_ANNOUNCEMENT_DATE = "2026-11-16";

export interface ThaiPriceSource {
  titleTh: string;
  titleEn: string;
  issuer: string;
  announcementDate: string;
  sourceFile: string;
  sourceSha256: string;
  convertedAt: string;
  note: string;
}

export interface ThaiPriceRow {
  id: string;
  nameEn: string;
  nameTh?: string;
  strength: string;
  dosageForm: string;
  unit: string;
  /** Median price per unit in THB including VAT, or null when the source has no numeric price. */
  priceThb: number | null;
  /** Original cell text for fields that could not be parsed. */
  raw?: Record<string, string>;
}

export interface ThaiPriceData {
  source: ThaiPriceSource;
  rows: ThaiPriceRow[];
}

export type ThaiPriceMatchKind = "exact" | "salt" | "base" | "prefix" | "alias" | "combination";

export interface ThaiPriceCandidate {
  row: ThaiPriceRow;
  /** Higher is a closer match; exact generic name ranks first. */
  score: number;
  match: ThaiPriceMatchKind;
  /** 1-based position in the returned list. */
  rank: number;
}

function basePath(): string {
  const raw = import.meta.env.BASE_URL;
  const base = typeof raw === "string" && raw.length > 0 ? raw : "/";
  return base.endsWith("/") ? base : `${base}/`;
}

/** Absolute or base-relative URL of the bundled Thai median price JSON. */
export function thaiPriceUrl(baseUrl?: string): string {
  const base = baseUrl ?? basePath();
  const normalised = base.endsWith("/") ? base : `${base}/`;
  return `${normalised}${THAI_PRICE_PATH}`;
}

function isThaiPriceData(value: unknown): value is ThaiPriceData {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<ThaiPriceData>;
  return (
    Array.isArray(data.rows) &&
    !!data.source &&
    typeof data.source === "object" &&
    typeof data.source.announcementDate === "string" &&
    typeof data.source.sourceSha256 === "string"
  );
}

/** Load the bundled Thai median price list as an envelope. Never throws to the UI. */
export async function fetchThaiPrices(): Promise<Envelope<ThaiPriceData>> {
  const url = thaiPriceUrl();
  const envelope = await fetchJson<ThaiPriceData>(url, THAI_PRICE_SOURCE);
  if (envelope.data !== null && !isThaiPriceData(envelope.data)) {
    return { ...envelope, data: null, error: "Invalid Thai median price data" };
  }
  return envelope;
}

// Salt, ester and hydrate words that may follow a generic name. Used only to decide whether
// the words after a base-name match are a salt rather than an unrelated ingredient.
const SALT_TOKENS = new Set([
  "hydrochloride",
  "hcl",
  "hydrobromide",
  "hbr",
  "sulfate",
  "sulphate",
  "maleate",
  "tartrate",
  "fumarate",
  "hemifumarate",
  "citrate",
  "sodium",
  "potassium",
  "calcium",
  "magnesium",
  "phosphate",
  "acetate",
  "succinate",
  "mesylate",
  "mesilate",
  "dimesilate",
  "besylate",
  "besilate",
  "tosylate",
  "bromide",
  "nitrate",
  "lactate",
  "gluconate",
  "carbonate",
  "stearate",
  "palmitate",
  "dimaleate",
  "maleate",
  "acetonate",
  "trifenatate",
  "xinafoate",
  "propionate",
  "valerate",
  "dipropionate",
  "dihydrate",
  "monohydrate",
  "anhydrous",
  "hydrate",
  "disodium",
  "dipotassium",
  "hemihydrate",
  "hyclate",
  "pamoate",
  "embonate",
  "medoxomil",
]);

/** Lowercase NFKC text split on every non letter or digit: "+", "/", spaces and brackets break tokens. */
export function priceTokens(text: string): string[] {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 0);
}

function stripTrailingSalts(tokens: string[]): string[] {
  let end = tokens.length;
  while (end > 0 && SALT_TOKENS.has(tokens[end - 1])) end -= 1;
  return tokens.slice(0, end);
}

function sameTokens(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((token, index) => token === b[index]);
}

function startsWithTokens(tokens: string[], prefix: string[]): boolean {
  return tokens.length > prefix.length && prefix.every((token, index) => token === tokens[index]);
}

interface DirectMatch {
  score: number;
  match: ThaiPriceMatchKind;
}

/** Match query tokens against one ingredient name (no "+" splitting). */
function matchSingle(query: string[], name: string): DirectMatch | null {
  const rowTokens = priceTokens(name);
  if (query.length === 0 || rowTokens.length === 0) return null;

  if (sameTokens(rowTokens, query)) return { score: 100, match: "exact" };

  // Salt and base forms: "metformin" matches "Metformin hydrochloride", and the reverse.
  const queryBase = stripTrailingSalts(query);
  const rowBase = stripTrailingSalts(rowTokens);
  if (queryBase.length > 0 && rowBase.length > 0 && sameTokens(rowBase, queryBase)) {
    if (rowTokens.length > query.length) return { score: 92, match: "salt" };
    if (query.length > rowTokens.length) return { score: 88, match: "base" };
    // Same base, different salt spelling, for example "metformin hcl" vs "metformin hydrochloride".
    return { score: 90, match: "salt" };
  }

  // Whole-token prefix: "insulin" matches "Insulin human", but "metformin" never matches
  // "Metformins" because tokens are compared whole.
  if (startsWithTokens(rowTokens, query)) return { score: 80, match: "prefix" };

  // Parenthetical alias: "Hydrochlorothiazide (HCTZ)" also matches "hctz".
  const aliases = [...name.matchAll(/\(([^()]+)\)/g)].map((match) => priceTokens(match[1]));
  if (aliases.some((alias) => sameTokens(alias, query))) return { score: 74, match: "alias" };

  return null;
}

function candidateFor(query: string[], row: ThaiPriceRow): DirectMatch | null {
  if (!row.nameEn.includes("+")) {
    return matchSingle(query, row.nameEn);
  }

  // Combination products ("Metformin+Dapagliflozin", "Amiloride hydrochloride + Hydrochlorothiazide"):
  // an exact match on the whole combination is kept, while a match on one component is offered
  // only as a lower-ranked candidate, never as a single-ingredient match.
  const whole = matchSingle(query, row.nameEn);
  if (whole?.match === "exact") return whole;

  const components = row.nameEn.split("+").map((part) => matchSingle(query, part));
  const best = components.filter((item): item is DirectMatch => item !== null).sort((a, b) => b.score - a.score)[0];
  if (!best) return null;
  return { score: best.score - 40, match: "combination" };
}

/**
 * Find candidate rows for an ingredient. Matching is case-insensitive, whole-token and tolerates
 * salts. Returns a ranked list (exact, salt or base form, prefix or alias, then combination
 * products); an empty list means the ingredient is not on the list. Never returns one silent pick.
 */
export function findThaiPriceCandidates(ingredient: string, rows: readonly ThaiPriceRow[]): ThaiPriceCandidate[] {
  const query = priceTokens(ingredient);
  if (query.length === 0 || rows.length === 0) return [];
  const scored: Array<{ row: ThaiPriceRow; score: number; match: ThaiPriceMatchKind; index: number; size: number }> = [];
  rows.forEach((row, index) => {
    const hit = candidateFor(query, row);
    if (!hit) return;
    scored.push({ row, score: hit.score, match: hit.match, index, size: priceTokens(row.nameEn).length });
  });
  scored.sort((a, b) => b.score - a.score || a.size - b.size || a.index - b.index);
  return scored.map((item, index) => ({
    row: item.row,
    score: item.score,
    match: item.match,
    rank: index + 1,
  }));
}

/**
 * Annual value = expected annual units x median price per unit. Returns null when the quantity
 * is not a positive finite number or the row has no numeric price. The caller labels the result
 * as an estimate at the public-sector median price ceiling, not a sales forecast.
 */
export function estimateAtMedian(quantity: number, priceThb: number | null): number | null {
  if (priceThb === null || !Number.isFinite(priceThb) || priceThb < 0) return null;
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  const value = quantity * priceThb;
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

/** Short display form of a SHA-256 hash for the source line. */
export function shortHash(sha256: string, length = 12): string {
  return sha256.slice(0, length);
}
