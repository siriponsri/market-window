import type { ActionResult, FieldError, ProjectedRow } from "../index.ts";

export interface Candidate {
  id: string;
  names: string[];
  brands: string[];
  presentations: Record<string, string>[];
}
export interface ImportRow extends ProjectedRow {
  line: number;
  original: string;
  fields: Record<string, string>;
  status: "known" | "duplicate" | "ambiguous" | "unmatched" | "conflict" | "invalid" | "rejected";
  reason: string;
  candidateIds: string[];
  drugId: string | null;
  errors: FieldError[];
}

const fields = ["drug_id", "ingredient", "brand", "salt", "form", "route", "strength", "note"];
const presentationFields = ["salt", "form", "route", "strength"];
const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ");
type CsvRecord = { line: number; original: string; cells: string[]; error?: string };

function csvRecords(text: string): CsvRecord[] {
  const records: CsvRecord[] = [];
  let line = 1, startLine = 1, start = 0;
  let cells: string[] = [], cell = "", error: string | undefined;
  let state: "start" | "bare" | "quoted" | "closed" = "start";
  const finish = (end: number, next: number) => {
    records.push({ line: startLine, original: text.slice(start, end), cells: [...cells, cell], error });
    start = next;
    startLine = line + 1;
    cells = [];
    cell = "";
    error = undefined;
    state = "start";
  };
  for (let i = text.startsWith("\uFEFF") ? 1 : 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\r" || ch === "\n") {
      const end = i;
      if (ch === "\r" && text[i + 1] === "\n") i++;
      if (state === "quoted") cell += text.slice(end, i + 1);
      else finish(end, i + 1);
      line++;
    } else if (state === "quoted") {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else state = "closed";
    } else if (ch === ",") {
      cells.push(cell);
      cell = "";
      state = "start";
    } else if (ch === '"' && state === "start") {
      state = "quoted";
    } else {
      if (state === "closed" || ch === '"') error ??= "Unexpected character after or inside a quoted field.";
      state = "bare";
      cell += ch;
    }
  }
  if ((state as string) === "quoted") error = "Unterminated quoted field.";
  if (start < text.length) finish(text.length, text.length);
  return records;
}

export function failure(field: string, rowId: string, code: string, message: string): ActionResult<never> {
  return { ok: false, errors: [{ field, rowId, code, message }] };
}

export function parsePortfolio(csv: string, candidates: Candidate[], importId: string): ActionResult<ImportRow[]> {
  if (csv.length > 1_048_576 || /[\u0000\p{Surrogate}]/u.test(csv) || new TextEncoder().encode(csv).length > 1_048_576) {
    return failure("csv", importId, "invalid_csv", "Use a valid UTF-8 CSV of up to 1 MiB.");
  }
  const [header, ...body] = csvRecords(csv);
  const columns = header?.cells.map(normalize) ?? [];
  if (!header || header.error || new Set(columns).size !== columns.length || columns.some((key) => !fields.includes(key)) ||
      !["drug_id", "ingredient", "brand"].some((key) => columns.includes(key))) {
    return failure("csv", importId + ":1", "invalid_header", "Use distinct CSV headers including drug_id, ingredient or brand.");
  }
  const prior = new Map<string, number>();
  const rows = body.filter((row) => row.original.trim().length > 0).map((record): ImportRow => {
    const id = importId + ":" + record.line;
    const input = Object.fromEntries(columns.map((name, i) => [name, record.cells[i] ?? ""]));
    const row = { id, line: record.line, original: record.original, fields: input, errors: [] as FieldError[] };
    const result = (status: ImportRow["status"], reason: string, matches: Candidate[] = [], drugId: string | null = null) =>
      ({ ...row, status, reason, candidateIds: matches.map((item) => item.id).sort(), drugId });
    if (record.error || columns.length !== record.cells.length) {
      row.errors.push({ rowId: id, field: "csv", code: "invalid_record", message: record.error ?? "Column count differs from header." });
      return result("invalid", "parse_error");
    }
    const suppliedId = input.drug_id?.trim();
    const identity = normalize(input.ingredient ?? "");
    const brand = normalize(input.brand ?? "");
    const named = (values: string[], term: string) => values.some((value) => normalize(value) === term);
    const brands = brand ? candidates.filter((item) => named(item.brands, brand)) : [];
    const matches = suppliedId
      ? candidates.filter((item) => item.id === suppliedId)
      : identity ? candidates.filter((item) => named(item.names, identity)) : brands;
    if (brands.length > 1) return result("ambiguous", "ambiguous_brand", [...new Set([...matches, ...brands])]);
    if (!matches.length) return result("unmatched", suppliedId ? "unknown_stable_id" : "no_exact_match");
    if (matches.length > 1) return result("ambiguous", "nonunique_identity", matches);
    const candidate = matches[0];
    if ((identity && !named(candidate.names, identity)) || (brand && brands.length > 0 && brands[0] !== candidate)) {
      return result("conflict", "conflicting_identity", matches);
    }
    const given = presentationFields.filter((key) => !!normalize(input[key] ?? ""));
    if (given.length && !candidate.presentations.some((item) =>
      given.every((key) => normalize(item[key] ?? "") === normalize(input[key]))
    )) return result("conflict", "presentation_requires_confirmation", matches);
    const key = JSON.stringify([candidate.id, ...presentationFields.map((key) => normalize(input[key] ?? ""))]);
    if (prior.has(key)) return { ...result("duplicate", "same_identity_and_presentation", matches, candidate.id), duplicateOf: prior.get(key) };
    prior.set(key, record.line);
    return result("known", suppliedId ? "stable_id" : "unique_exact_identity", matches, candidate.id);
  });
  return { ok: true, data: rows };
}
