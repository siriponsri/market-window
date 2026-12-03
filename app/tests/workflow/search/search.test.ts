import { describe, expect, it } from "vitest";
import { readSearchRecord } from "../../../src/lib/workflow/search.ts";
import fixture from "./fixtures.json";

const [main, other, empty] = fixture.records;

describe("P05 search projection", () => {
  it("copies every documented value in recorded order", () => {
    expect(readSearchRecord(fixture.records, main.caseId)).toEqual({
      ...main, notice: fixture.notice,
    });
  });

  it("preserves explicit states and distinguishes null counts from zero", () => {
    const result = readSearchRecord(fixture.records, main.caseId)!;
    expect(result.rows.map(({ state, hitCount }) => [state, hitCount])).toEqual([
      ["EXECUTED_ZERO_HITS", 0],
      ["EXECUTED_WITH_HITS", 2],
      ["BLOCKED_SOURCE", null],
      ["EXCLUDED_MARKET", null],
      ["NOT_RUN_QUERY", null],
    ]);
  });

  it("selects only the exact case and preserves a recorded empty case", () => {
    expect(readSearchRecord(fixture.records, other.caseId)).toEqual({
      ...other, notice: fixture.notice,
    });
    expect(readSearchRecord(fixture.records, empty.caseId)).toEqual({
      ...empty, notice: fixture.notice,
    });
    expect(readSearchRecord(fixture.records, "FIXTURE-CASE-01")).toBeNull();
    expect(readSearchRecord(null, main.caseId)).toBeNull();
  });

  it("rejects ambiguous case and search identifiers", () => {
    expect(readSearchRecord([main, main], main.caseId)).toBeNull();
    expect(readSearchRecord([{ ...main, rows: [main.rows[0], main.rows[0]] }], main.caseId)).toBeNull();
  });

  it("withholds malformed rows without transforming them into gap states", () => {
    for (const changes of fixture.invalidRows) {
      const records = [{ ...main, rows: [...main.rows, { ...main.rows[0], ...changes, id: "invalid" }] }];
      expect(readSearchRecord(records, main.caseId), JSON.stringify(changes)).toBeNull();
    }
    const { coverageEnd, ...missingField } = main.rows[0];
    expect(readSearchRecord([{ ...main, rows: [missingField] }], main.caseId)).toBeNull();
  });
});
