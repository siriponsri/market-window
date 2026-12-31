// Deterministic extraction from a pasted chatbot answer (D122, LIVE-4).
// No model calls: US patent numbers, one stated expiry date next to a patent,
// NCT ids, and company names only from a JSON key `anda_holders` or a line
// starting with "ANDA holders:" / "Generic manufacturers:".

import { normaliseHolderName } from "./normalise.ts";

export interface ExtractedPatent {
  /** Digits only (US prefix and kind code removed), for example `8617595`. */
  number: string;
  /** Canonical `YYYY-MM-DD` stated next to the patent, or null. */
  expiry: string | null;
}

export interface ExtractedCompany {
  raw: string;
  normalised: string;
}

export type CompanySource = "json" | "line" | "none";

export interface ExtractedAnswer {
  patents: ExtractedPatent[];
  ncts: string[];
  companies: ExtractedCompany[];
  companiesSource: CompanySource;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Validate a calendar date and return canonical `YYYY-MM-DD`, or null. */
export function toIsoDate(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1000 || year > 2999 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

interface PatentOccurrence {
  start: number;
  end: number;
  number: string;
  expiry: string | null;
}

interface DateOccurrence {
  index: number;
  end: number;
  iso: string;
}

const COMMA_PATENT_RE = /(?<![\d$])\b(\d{1,2}),(\d{3}),(\d{3})(?!\d|,\d)/g;
const PREFIXED_PATENT_RE =
  /\b(?:(?:U\.?S\.?)\s*(?:patent\s*)?(?:no\.?\s*|number\s*)?|patent\s*(?:no\.?\s*|number\s*)?)(\d{7,8})(?!\d)/gi;
const NCT_RE = /\bNCT\s*(\d{8})(?![\dA-Za-z])/gi;
const ISO_DATE_RE = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
const MONTH_DATE_RE =
  /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2}),?\s+(\d{4})\b/gi;
const ANDA_LINE_RE = /^[ \t]*(?:ANDA holders|Generic manufacturers)[ \t]*:[ \t]*(.+)$/gim;

function prefixExcluded(text: string, tokenStart: number): boolean {
  const prefix = text.slice(Math.max(0, tokenStart - 30), tokenStart);
  if (/(?<![A-Za-z])(?:NDA|ANDA)[\s#.:-]*$/i.test(prefix)) return true;
  if (/(?:\bUSD|US\$|[$€£¥])\s*$/i.test(prefix)) return true;
  return false;
}

function extractPatentOccurrences(text: string): PatentOccurrence[] {
  const out: PatentOccurrence[] = [];
  for (const match of text.matchAll(COMMA_PATENT_RE)) {
    const start = match.index ?? 0;
    if (prefixExcluded(text, start)) continue;
    const digits = `${match[1]}${match[2]}${match[3]}`.replace(/^0+/, "");
    if (digits.length < 7 || digits.length > 8) continue;
    out.push({ start, end: start + match[0].length, number: digits, expiry: null });
  }
  for (const match of text.matchAll(PREFIXED_PATENT_RE)) {
    const start = match.index ?? 0;
    const tokenStart = start + match[0].length - match[1].length;
    if (prefixExcluded(text, tokenStart)) continue;
    const digits = match[1].replace(/^0+/, "");
    if (digits.length < 7 || digits.length > 8) continue;
    out.push({ start, end: start + match[0].length, number: digits, expiry: null });
  }
  out.sort((a, b) => a.start - b.start || a.end - b.end);
  return out;
}

function extractDates(text: string): DateOccurrence[] {
  const out: DateOccurrence[] = [];
  for (const match of text.matchAll(ISO_DATE_RE)) {
    const iso = toIsoDate(Number(match[1]), Number(match[2]), Number(match[3]));
    if (!iso) continue;
    const index = match.index ?? 0;
    out.push({ index, end: index + match[0].length, iso });
  }
  for (const match of text.matchAll(MONTH_DATE_RE)) {
    const month = MONTHS[match[1].slice(0, 3).toLowerCase()];
    const iso = month ? toIsoDate(Number(match[3]), month, Number(match[2])) : null;
    if (!iso) continue;
    const index = match.index ?? 0;
    out.push({ index, end: index + match[0].length, iso });
  }
  out.sort((a, b) => a.index - b.index || a.end - b.end);
  return out;
}

function attachExpiries(patents: PatentOccurrence[], dates: DateOccurrence[]): void {
  for (const date of dates) {
    // Prefer the closest patent stated before the date, so a list such as
    // "patent 1 (date 1); patent 2 (date 2)" pairs each date with its own patent
    // even when the next patent starts soon after the semicolon. Only a date
    // that follows no patent (for example "date (patent)") looks forward.
    let best = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let i = 0; i < patents.length; i += 1) {
      const patent = patents[i];
      if (date.index < patent.end) continue;
      const distance = date.index - patent.end;
      if (distance <= 140 && distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    if (best < 0) {
      for (let i = 0; i < patents.length; i += 1) {
        const patent = patents[i];
        if (date.end > patent.start) continue;
        const distance = patent.start - date.end;
        if (distance <= 60 && distance < bestDistance) {
          bestDistance = distance;
          best = i;
        }
      }
    }
    if (best >= 0 && patents[best].expiry === null) patents[best].expiry = date.iso;
  }
}

function extractPatents(text: string): ExtractedPatent[] {
  const occurrences = extractPatentOccurrences(text);
  attachExpiries(occurrences, extractDates(text));
  const byNumber = new Map<string, ExtractedPatent>();
  for (const occurrence of occurrences) {
    const existing = byNumber.get(occurrence.number);
    if (!existing) {
      byNumber.set(occurrence.number, { number: occurrence.number, expiry: occurrence.expiry });
    } else if (existing.expiry === null && occurrence.expiry !== null) {
      existing.expiry = occurrence.expiry;
    }
  }
  return [...byNumber.values()];
}

function extractNcts(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const match of text.matchAll(NCT_RE)) {
    const id = `NCT${match[1]}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

const IGNORED_NAMES = new Set([
  "unknown", "n/a", "na", "none", "not known", "i don't know", "not answered", "null", "[]",
]);

const LEGAL_SUFFIX_TOKEN_RE =
  /^(?:Inc|Incorporated|LLC|Ltd|Limited|Pvt|Private|Co|Company|Corp|Corporation|PLC|LP|LLP|GmbH|AG|SA|NV|BV|AB|AS|Oy|SRL|SpA|KG|KGaA|PTE|SDN|BHD)\.?$/i;

function cleanCompanyCandidate(value: string): string {
  let name = String(value ?? "").trim();
  name = name.replace(/^["'`]+|["'`]+$/g, "");
  name = name.replace(/^(?:[-*•]|\d+[.)])\s+/, "");
  name = name.replace(/\s+/g, " ").trim();
  return name;
}

function splitCompaniesOnCommas(part: string): string[] {
  const segments = part.split(",");
  const merged: string[] = [];
  let current = "";
  for (const segment of segments) {
    const trimmed = segment.trim();
    if (!trimmed) continue;
    if (current && LEGAL_SUFFIX_TOKEN_RE.test(trimmed)) {
      current = `${current}, ${trimmed}`;
    } else {
      if (current) merged.push(current);
      current = trimmed;
    }
  }
  if (current) merged.push(current);
  return merged;
}

function pushCompanies(out: ExtractedCompany[], seen: Set<string>, candidates: string[]): void {
  for (const candidate of candidates) {
    const raw = cleanCompanyCandidate(candidate);
    if (!raw) continue;
    if (IGNORED_NAMES.has(raw.toLowerCase())) continue;
    const normalised = normaliseHolderName(raw);
    if (!normalised || seen.has(normalised)) continue;
    seen.add(normalised);
    out.push({ raw, normalised });
  }
}

function companiesFromJsonValue(value: unknown): string[] | null {
  let parsed: unknown = null;
  if (typeof value === "string") {
    const cleaned = value.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    if (!cleaned) return null;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const first = cleaned.indexOf("{");
      const last = cleaned.lastIndexOf("}");
      if (first < 0 || last <= first) return null;
      try {
        parsed = JSON.parse(cleaned.slice(first, last + 1));
      } catch {
        return null;
      }
    }
  } else {
    parsed = value;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const holderValue = (parsed as { anda_holders?: unknown }).anda_holders;
  if (!Array.isArray(holderValue)) return null;
  const names: string[] = [];
  for (const entry of holderValue) {
    if (typeof entry === "string") {
      names.push(entry);
    } else if (entry && typeof entry === "object") {
      const record = entry as Record<string, unknown>;
      for (const key of ["name", "holder", "company", "sponsor"]) {
        if (typeof record[key] === "string") {
          names.push(record[key] as string);
          break;
        }
      }
    }
  }
  return names;
}

function extractCompanies(text: string): { companies: ExtractedCompany[]; source: CompanySource } {
  const companies: ExtractedCompany[] = [];
  const seen = new Set<string>();

  const jsonNames = companiesFromJsonValue(text);
  if (jsonNames !== null) {
    pushCompanies(companies, seen, jsonNames);
    return { companies, source: "json" };
  }

  let foundLine = false;
  for (const match of text.matchAll(ANDA_LINE_RE)) {
    foundLine = true;
    const line = match[1];
    const candidates = line
      .split(";")
      .flatMap((part) => splitCompaniesOnCommas(part));
    pushCompanies(companies, seen, candidates);
  }
  return { companies, source: foundLine ? "line" : "none" };
}

export function extractAnswer(text: string): ExtractedAnswer {
  const input = typeof text === "string" ? text : "";
  const companies = extractCompanies(input);
  return {
    patents: extractPatents(input),
    ncts: extractNcts(input),
    companies: companies.companies,
    companiesSource: companies.source,
  };
}
