// Deterministic report validator.
// - Every number in an item's Thai or English text must exist in the
//   snapshot view given to the writer, the deterministic diff, or the cited
//   research text.
// - Every item needs at least one source; official sources must be snapshot
//   sources and web sources must be URLs returned by the research provider.
// - Text may not contain letters from a script the report never uses; low-cost
//   models sometimes slip a Chinese or Russian word into Thai.
// Failing items are dropped and counted, never repaired.

import type {
  MonitorSnapshot,
  ReportItem,
  ReportSections,
  SnapshotDiff,
  SourceKind,
  SourceRef,
} from "./model";
import { writerView } from "./writer-view";

const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";
const EASTERN_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function normaliseDigits(text: string): string {
  return text.replace(/[๐-๙٠-٩]/g, (char) => {
    const thai = THAI_DIGITS.indexOf(char);
    if (thai >= 0) return String(thai);
    return String(EASTERN_DIGITS.indexOf(char));
  });
}

const NUMBER_PATTERN = /\d+(?:[.,]\d+)*/g;

export function extractNumbers(text: string): number[] {
  const out: number[] = [];
  const matches = normaliseDigits(text).match(NUMBER_PATTERN) ?? [];
  for (const raw of matches) {
    const parsed = Number(raw.replace(/,/g, ""));
    if (Number.isFinite(parsed)) out.push(parsed);
  }
  return out;
}

export function numberSet(texts: string[]): Set<number> {
  const set = new Set<number>();
  for (const text of texts) for (const value of extractNumbers(text)) set.add(value);
  return set;
}

export interface ValidationContext {
  snapshot: MonitorSnapshot;
  diff: SnapshotDiff;
  researchText: string;
  researchSourceUrls: string[];
}

const FOREIGN_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}]/u;

export interface ValidationResult {
  sections: ReportSections;
  droppedCount: number;
  droppedReasons: string[];
}

export function parseWriterJson(text: string): Record<string, unknown> {
  const withoutFence = text.replace(/```(?:json)?/gi, "").trim();
  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");
  const slice = start >= 0 && end > start ? withoutFence.slice(start, end + 1) : withoutFence;
  const parsed: unknown = JSON.parse(slice);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("writer output is not a JSON object");
  return parsed as Record<string, unknown>;
}

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function validateSources(
  raw: unknown,
  officialUrls: Set<string>,
  researchUrls: Set<string>,
): { ok: true; sources: SourceRef[] } | { ok: false; reason: string } {
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, reason: "no_sources" };
  const sources: SourceRef[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return { ok: false, reason: "bad_source" };
    const item = entry as Record<string, unknown>;
    const kind = item.kind;
    if (kind !== "official" && kind !== "web") return { ok: false, reason: "bad_source_kind" };
    if (!isHttpUrl(item.url)) return { ok: false, reason: "bad_source_url" };
    const url = (item.url as string).trim();
    const label = typeof item.label === "string" && item.label.trim() ? item.label.trim().slice(0, 200) : "";
    if (!label) return { ok: false, reason: "missing_source_label" };
    const kindTyped = kind as SourceKind;
    if (kindTyped === "official" && !officialUrls.has(url)) return { ok: false, reason: "unknown_official_source" };
    if (kindTyped === "web" && !researchUrls.has(url)) return { ok: false, reason: "unknown_web_source" };
    const key = `${kindTyped}|${url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push({ url, label, kind: kindTyped });
  }
  if (sources.length === 0) return { ok: false, reason: "no_sources" };
  return { ok: true, sources };
}

const SECTION_KEYS = ["marketTrend", "patentTrend", "summary", "nextActions"] as const;
const MAX_ITEMS_PER_SECTION = 30;

export function validateWriterOutput(raw: Record<string, unknown>, context: ValidationContext): ValidationResult {
  const allowedNumbers = numberSet([
    JSON.stringify(writerView(context.snapshot)),
    JSON.stringify(context.diff),
    context.researchText,
  ]);
  const officialUrls = new Set(context.snapshot.officialSources.map((source) => source.url));
  const researchUrls = new Set(context.researchSourceUrls);

  const sections: ReportSections = { marketTrend: [], patentTrend: [], summary: [], nextActions: [] };
  let droppedCount = 0;
  const droppedReasons: string[] = [];

  for (const key of SECTION_KEYS) {
    const list = raw[key];
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      if (sections[key].length >= MAX_ITEMS_PER_SECTION) {
        droppedCount += 1;
        droppedReasons.push("too_many_items");
        continue;
      }
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        droppedCount += 1;
        droppedReasons.push("bad_item");
        continue;
      }
      const item = entry as Record<string, unknown>;
      const text = typeof item.text === "string" ? item.text.trim() : "";
      const textEn = typeof item.textEn === "string" ? item.textEn.trim() : "";
      if (!text || !textEn) {
        droppedCount += 1;
        droppedReasons.push("missing_text");
        continue;
      }
      const itemText = `${text}\n${textEn}`.slice(0, 4000);
      if (/https?:\/\/|\bwww\./iu.test(itemText)) {
        droppedCount += 1;
        droppedReasons.push("inline_source_url");
        continue;
      }
      if (FOREIGN_SCRIPT.test(itemText)) {
        droppedCount += 1;
        droppedReasons.push("foreign_script");
        continue;
      }
      const numbers = extractNumbers(itemText);
      const invented = numbers.find((value) => !allowedNumbers.has(value));
      if (invented !== undefined) {
        droppedCount += 1;
        droppedReasons.push("number_not_in_context");
        continue;
      }
      const sources = validateSources(item.sources, officialUrls, researchUrls);
      if (!sources.ok) {
        droppedCount += 1;
        droppedReasons.push(sources.reason);
        continue;
      }
      const clean: ReportItem = { text: text.slice(0, 2000), textEn: textEn.slice(0, 2000), sources: sources.sources };
      sections[key].push(clean);
    }
  }

  return { sections, droppedCount, droppedReasons };
}
