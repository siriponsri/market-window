/** P05 projection of admitted, receipted search records. This module does not run searches. */
export type SearchState =
  | "EXECUTED_ZERO_HITS"
  | "EXECUTED_WITH_HITS"
  | "BLOCKED_SOURCE"
  | "EXCLUDED_MARKET"
  | "NOT_RUN_QUERY";

export interface SearchRow {
  id: string;
  sourceId: string;
  market: string;
  state: SearchState;
  corpusSnapshot: string | null;
  coverageEnd: string | null;
  executedOn: string | null;
  queryTerms: string[] | null;
  filters: string[] | null;
  indexEdition: string | null;
  depth: string | null;
  hitCount: number | null;
  hitUnit: string | null;
  reason: string | null;
  traceIds: string[];
}

export interface SearchRecord {
  caseId: string;
  rows: SearchRow[];
  notice: string;
}

const NOTICE = "Counts describe the recorded source, market and query. A zero-hit search does not establish that no patents exist.";
const requiredText = ["id", "sourceId", "market"] as const;
const nullableText = ["corpusSnapshot", "coverageEnd", "executedOn", "indexEdition", "depth", "hitUnit", "reason"] as const;
const nullableLists = ["queryTerms", "filters"] as const;
const rowFields = new Set<string>([
  ...requiredText, ...nullableText, ...nullableLists, "state", "hitCount", "traceIds",
]);

function object(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function textList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(text);
}

function searchRow(value: unknown): value is SearchRow {
  if (!object(value) || Object.keys(value).length !== rowFields.size
    || Object.keys(value).some((key) => !rowFields.has(key))
    || !requiredText.every((key) => text(value[key]))
    || !nullableText.every((key) => value[key] === null || text(value[key]))
    || !nullableLists.every((key) => value[key] === null || textList(value[key]))
    || !textList(value.traceIds) || value.traceIds.length === 0) return false;

  const { hitCount, hitUnit, reason, state } = value;
  switch (state) {
    case "EXECUTED_ZERO_HITS":
      return hitCount === 0 && hitUnit !== null;
    case "EXECUTED_WITH_HITS":
      return typeof hitCount === "number" && Number.isSafeInteger(hitCount) && hitCount > 0 && hitUnit !== null;
    case "BLOCKED_SOURCE":
      return hitCount === null && hitUnit === null && reason !== null;
    case "EXCLUDED_MARKET":
    case "NOT_RUN_QUERY":
      return hitCount === null && hitUnit === null;
    default:
      return false;
  }
}

/** Call after the reader checks pack admission, current binding, cutoff and trace resolution.
 * Null indicates an absent or invalid record. An explicit record with no rows stays empty.
 */
export function readSearchRecord(records: unknown, caseId: string): SearchRecord | null {
  if (!Array.isArray(records) || !text(caseId)) return null;
  const matches = records.filter((record) => object(record) && record.caseId === caseId);
  if (matches.length !== 1) return null;
  const { rows } = matches[0];
  if (!Array.isArray(rows) || !rows.every(searchRow)
    || new Set(rows.map((row) => row.id)).size !== rows.length) return null;

  return { caseId, rows, notice: NOTICE };
}
