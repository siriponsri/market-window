import { describe, expect, it, vi } from "vitest";
import { checkForecast } from "../../src/lib/forecast/contract.ts";
import { listPackIssues, listPacks, loadPack, PACK_ZONES } from "../../src/lib/forecast/packs/index.ts";
import rawFan from "../../src/lib/forecast/packs/scmd-42109611000001109-428673006.fan.json";
import rawRecord from "../../src/lib/forecast/packs/scmd-42109611000001109-428673006.forecast.json";

const paracetamolId = "scmd-42109611000001109-428673006";
const packIds = listPacks().map(({ id }) => id);

describe("bundled forecast packs", () => {
  it("lists 12 valid packs with distinct ids and the expected selection groups", () => {
    const summaries = listPacks();
    expect(summaries).toHaveLength(12);
    expect(new Set(packIds).size).toBe(12);
    expect(listPackIssues()).toEqual([]);
    expect(summaries.filter(({ selectionGroup }) => selectionGroup === "high-volume")).toHaveLength(6);
    expect(summaries.filter(({ selectionGroup }) => selectionGroup === "intermittent")).toHaveLength(3);
    expect(summaries.filter(({ selectionGroup }) => selectionGroup === "declining")).toHaveLength(3);
    expect(summaries.find(({ id }) => id === paracetamolId)).toEqual({
      id: paracetamolId,
      vmpName: "Paracetamol 500mg tablets",
      unit: "TABLET",
      selectionGroup: "high-volume",
      latestObservedMonth: "2026-03",
    });
  });

  it("exports the display boundaries in months from the data origin", () => {
    expect(PACK_ZONES).toEqual({
      calibrated: { start: 1, end: 12 },
      indicative: { start: 13, end: 30 },
      scenario: { start: 31, end: 36 },
    });
  });

  it.each(packIds)("%s has a valid annual record and three monthly display zones", (id) => {
    const { record, fan } = loadPack(id);
    expect(checkForecast(record).ok).toBe(true);
    expect(record.synthetic).toBe(false);
    expect(record.unit).toBe(fan.series.unit_name);
    expect(record.issue_date).toBe(fan.issue_date);
    expect(fan.monthly.map(({ zone }) => zone)).toEqual([
      ...Array(12).fill("calibrated"),
      ...Array(18).fill("indicative"),
      ...Array(6).fill("scenario"),
    ]);
    for (const point of fan.monthly) {
      if (point.zone === "calibrated") {
        expect(Object.keys(point.intervals)).toEqual(["50", "80", "95"]);
        expect(point.assumption_range).toBeNull();
      } else {
        expect(point.intervals).toBeNull();
        expect(point.assumption_range[0]).toBeLessThanOrEqual(point.median);
        expect(point.assumption_range[1]).toBeGreaterThanOrEqual(point.median);
      }
    }
  });

  it("preserves elapsed, underway and prospective flags relative to the recorded decision date", () => {
    for (const id of packIds) {
      const { fan } = loadPack(id);
      expect(fan.decision_date).toBe("2026-12-06");
      expect(fan.monthly.filter(({ timing }) => timing === "elapsed").map(({ month }) => month)).toEqual([
        "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11",
      ]);
      expect(fan.monthly[8]).toMatchObject({ horizon: 9, month: "2026-12", timing: "underway" });
      expect(fan.monthly[9]).toMatchObject({ horizon: 10, month: "2027-01", timing: "prospective" });
      expect(fan.monthly.filter(({ timing }) => timing === "prospective")).toHaveLength(27);
    }
  });

  it("keeps both persistence probabilities in [0, 1] and annual calibration within the validated horizon", () => {
    for (const id of packIds) {
      const { record, fan } = loadPack(id);
      for (const model of ["chronos", "ets"] as const) {
        expect(fan.persistence.models[model].probability).toBeGreaterThanOrEqual(0);
        expect(fan.persistence.models[model].probability).toBeLessThanOrEqual(1);
      }
      for (const { values } of record.fields) {
        for (const value of values.filter(({ kind }) => kind === "calibrated_distribution")) {
          expect(value.year).toBeLessThanOrEqual(record.validated_horizon_years);
        }
      }
    }
  });

  it("returns the annual-only fixture with an explicit synthetic flag and throws for an unknown real id", () => {
    const { record, fan } = loadPack(undefined, { synthetic: true });
    expect(record.synthetic).toBe(true);
    expect(fan).toBeNull();
    expect(packIds).not.toContain(record.forecast_id);
    expect(() => loadPack(record.forecast_id)).toThrow("Unknown forecast pack");
  });

  it("gives callers independent copies of the validated pair", () => {
    const pack = loadPack(paracetamolId);
    pack.record.unit = "incorrect";
    pack.fan.monthly[0].median = -1;
    expect(loadPack(paracetamolId).record.unit).toBe("TABLET");
    expect(loadPack(paracetamolId).fan.monthly[0].median).toBeGreaterThanOrEqual(0);
  });

  it("excludes an invalid fan and exposes the reason without hiding valid packs", async () => {
    const fan = structuredClone(rawFan);
    fan.monthly[8].timing = "prospective";
    vi.resetModules();
    vi.doMock("../../src/lib/forecast/packs/scmd-42109611000001109-428673006.fan.json", () => ({ default: fan }));
    try {
      const reader = await import("../../src/lib/forecast/packs/index.ts");
      expect(reader.listPacks().map(({ id }) => id)).toEqual(packIds.filter((id) => id !== paracetamolId));
      const reason = "Fan pack: monthly horizon 9: expected zone calibrated and timing underway";
      expect(reader.listPackIssues()).toEqual([{ id: paracetamolId, reason }]);
      expect(() => reader.loadPack(paracetamolId)).toThrow(reason);
    } finally {
      vi.doUnmock("../../src/lib/forecast/packs/scmd-42109611000001109-428673006.fan.json");
      vi.resetModules();
    }
  });

  it("excludes a record that claims annual calibration beyond the validated horizon", async () => {
    const record = structuredClone(rawRecord);
    const market = record.fields.find(({ name }) => name === "market_units")!;
    market.values[0].kind = "calibrated_distribution";
    vi.resetModules();
    vi.doMock("../../src/lib/forecast/packs/scmd-42109611000001109-428673006.forecast.json", () => ({ default: record }));
    try {
      const reader = await import("../../src/lib/forecast/packs/index.ts");
      expect(reader.listPacks().map(({ id }) => id)).toEqual(packIds.filter((id) => id !== paracetamolId));
      const reason = expect.stringContaining("only allowed inside the validated horizon of 0 year");
      expect(reader.listPackIssues()).toEqual([{ id: paracetamolId, reason }]);
      expect(() => reader.loadPack(paracetamolId)).toThrow("only allowed inside the validated horizon of 0 year");
    } finally {
      vi.doUnmock("../../src/lib/forecast/packs/scmd-42109611000001109-428673006.forecast.json");
      vi.resetModules();
    }
  });
});
