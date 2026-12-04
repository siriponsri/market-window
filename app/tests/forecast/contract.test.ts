import { describe, expect, it } from "vitest";
import fixture from "../../src/lib/forecast/fixture.synthetic.json";
import { checkForecast, expectedUnit, FIELDS, FORECAST_VERSION, periodEnd, periodStart } from "../../src/lib/forecast/contract.ts";

const copy = () => structuredClone(fixture) as any;
const errorsOf = (record: unknown) => {
  const out = checkForecast(record);
  return out.ok ? [] : out.errors;
};
const field = (r: any, name: string) => r.fields.find((f: any) => f.name === name);

describe("commercial forecast contract", () => {
  it("accepts the synthetic fixture and labels it synthetic", () => {
    const out = checkForecast(fixture);
    expect(errorsOf(fixture)).toEqual([]);
    expect(out.ok && out.record.version).toBe(FORECAST_VERSION);
    expect(out.ok && out.record.synthetic).toBe(true);
    expect(out.ok && out.record.fields.map((f) => f.name)).toEqual([...FIELDS]);
  });

  it.each([undefined, "", "   ", 123])("requires a nonblank string forecast_id and rejects %j", (forecast_id) => {
    expect(checkForecast({ ...fixture, forecast_id })).toEqual({
      ok: false,
      errors: ["forecast_id must be a non-empty string"],
    });
  });

  it("keeps the fixture visibly synthetic and in the reserved test currency", () => {
    expect(fixture.currency).toBe("XTS");
    for (const s of [fixture.channel, fixture.unit, fixture.price_basis, fixture.supplier_definition]) expect(s).toMatch(/SYNTHETIC/);
    for (const s of fixture.scenarios) expect(s.label).toMatch(/SYNTHETIC/);
    for (const s of fixture.sources) expect(s.label).toMatch(/SYNTHETIC/);
  });

  it("accepts exactly five annual values per field with all four kinds represented", () => {
    const result = checkForecast(fixture);
    if (!result.ok) throw new Error(result.errors.join("\n"));
    const kinds = new Set(result.record.fields.flatMap((f) => f.values.map((v) => v.kind)));
    expect([...kinds].sort()).toEqual(["calibrated_distribution", "measured", "scenario", "unavailable"]);
    for (const f of result.record.fields) expect(f.values).toHaveLength(5);
  });

  it.each(["estimated", null, undefined])("rejects the out-of-contract kind %s", (kind) => {
    const r = copy();
    field(r, "market_units").values[0].kind = kind;
    expect(errorsOf(r).join("|")).toMatch(/market_units, year 1: kind is not in the closed set/);
  });

  it("rejects a measured or calibrated value without a source", () => {
    const r = copy();
    field(r, "market_units").values[0].source_id = null;
    expect(errorsOf(r).join("|")).toMatch(/market_units, year 1: a calibrated_distribution value needs a source id/);
    const m = copy();
    field(m, "unit_price").values[0].source_id = "SYN-SRC-404";
    expect(errorsOf(m).join("|")).toMatch(/source id SYN-SRC-404 is not defined/);
  });

  it("rejects a measured or calibrated value without a receipt, or with the receipt of another source", () => {
    const r = copy();
    field(r, "market_units").values[0].receipt_id = null;
    expect(errorsOf(r).join("|")).toMatch(/needs a receipt id/);
    const w = copy();
    field(w, "market_units").values[0].receipt_id = "SYN-RCP-2";
    expect(errorsOf(w).join("|")).toMatch(/does not belong to source/);
  });

  it.each(["source_id", "receipt_id"])("rejects a measured value without %s even with a scenario id", (key) => {
    const r = copy();
    const measured = field(r, "unit_price").values[0];
    measured[key] = null;
    measured.scenario_id = "SYN-SC-A";
    const missing = key === "source_id" ? "source" : "receipt";
    expect(errorsOf(r)).toContain(`field unit_price, year 1: a measured value needs a ${missing} id`);
  });

  it("rejects a scenario value without a scenario id, or with an undefined one", () => {
    const r = copy();
    field(r, "entrant_share").values[1].scenario_id = null;
    expect(errorsOf(r).join("|")).toMatch(/needs a scenario id/);
    const u = copy();
    field(u, "entrant_share").values[1].scenario_id = "SYN-SC-Z";
    expect(errorsOf(u).join("|")).toMatch(/scenario id SYN-SC-Z is not defined/);
  });

  it("rejects mixed units and mixed currencies", () => {
    const unit = copy();
    field(unit, "entrant_units").unit = "SYNTHETIC box";
    expect(errorsOf(unit).join("|")).toMatch(/entrant_units unit is "SYNTHETIC box", expected "SYNTHETIC tablet"/);
    const price = copy();
    field(price, "unit_price").unit = "XTS per SYNTHETIC box";
    expect(errorsOf(price).join("|")).toMatch(/unit_price unit is/);
    const currency = copy();
    field(currency, "gross_value").currency = "USD";
    expect(errorsOf(currency).join("|")).toMatch(/gross_value currency is "USD", expected "XTS"/);
    const share = copy();
    field(share, "entrant_share").currency = "XTS";
    expect(errorsOf(share).join("|")).toMatch(/entrant_share must not carry a currency/);
    expect(expectedUnit("unit_price", { unit: "tablet", currency: "THB" })).toBe("THB per tablet");
  });

  it.each([["unit", "USD per SYNTHETIC tablet"], ["currency", "USD"]])(
    "rejects a conflicting annual %s inside a field with a fixed unit and currency",
    (key, value) => {
      const r = copy();
      field(r, "unit_price").values[1][key] = value;
      expect(errorsOf(r)).toContain(`field unit_price, year 2: ${key} differs from the field`);
    },
  );

  it("rejects a simulated date placed in an observed-entry field", () => {
    const future = copy();
    future.launch.observed_entry_date = "2027-10-15";
    expect(errorsOf(future).join("|")).toMatch(/after the issue date, so it is a simulated date/);
    const relabelled = copy();
    relabelled.launch.modelled_kind = "observed";
    expect(errorsOf(relabelled).join("|")).toMatch(/modelled_kind must be "simulated"/);
  });

  it("rejects an observed entry that lies inside a simulated launch period still in the future", () => {
    const r = copy();
    r.launch.modelled_period = "2026-Q4";
    r.launch.observed_entry_date = "2026-12-01";
    expect(errorsOf(r).join("|")).toMatch(/inside the simulated launch period/);
  });

  it("accepts a real observed entry on or before the issue date", () => {
    const r = copy();
    r.launch.observed_entry_date = "2026-10-15";
    expect(errorsOf(r)).toEqual([]);
  });

  it("rejects an observed value dated after the issue date, and a measured range", () => {
    const late = copy();
    field(late, "unit_price").values[0].observed_on = "2027-01-01";
    expect(errorsOf(late).join("|")).toMatch(/cannot be measured/);
    const range = copy();
    field(range, "unit_price").values[0].low80 = 2;
    expect(errorsOf(range).join("|")).toMatch(/measured point value/);
  });

  it("allows a calibrated distribution only inside the validated horizon", () => {
    const r = copy();
    Object.assign(field(r, "market_units").values[1], { kind: "calibrated_distribution", source_id: "SYN-SRC-1", receipt_id: "SYN-RCP-1", scenario_id: null });
    expect(errorsOf(r).join("|")).toMatch(/only allowed inside the validated horizon of 1 year/);
    r.validated_horizon_years = 2;
    expect(errorsOf(r)).toEqual([]);
  });

  it("needs a reason, and no number, for an unavailable value", () => {
    const r = copy();
    field(r, "unit_price").values[4].reason = " ";
    field(r, "gross_value").values[4].median = 1;
    const found = errorsOf(r).join("|");
    expect(found).toMatch(/unit_price, year 5: an unavailable value needs a reason/);
    expect(found).toMatch(/gross_value, year 5: an unavailable value must not carry a number/);
  });

  it("checks the interval order, negatives and the share bound", () => {
    const r = copy();
    field(r, "market_units").values[1].low80 = 99999999;
    field(r, "market_units").values[2].low80 = -1;
    field(r, "entrant_share").values[4].high80 = 1.5;
    const found = errorsOf(r).join("|");
    expect(found).toMatch(/low80 <= median <= high80/);
    expect(found).toMatch(/cannot be negative/);
    expect(found).toMatch(/cannot exceed 1/);
  });

  it("requires five annual values in order and every field once", () => {
    const short = copy();
    field(short, "market_units").values.pop();
    expect(errorsOf(short).join("|")).toMatch(/market_units needs exactly 5 annual values/);
    const gap = copy();
    field(gap, "unit_price").values[2].year = 9;
    expect(errorsOf(gap).join("|")).toMatch(/year must be 3/);
    const missing = copy();
    missing.fields = missing.fields.filter((f: any) => f.name !== "gross_value");
    expect(errorsOf(missing).join("|")).toMatch(/field gross_value is missing/);
  });

  it("requires the record header: version, dates, channel, currency, baselines, horizon", () => {
    const r = copy();
    r.version = "mw-forecast/0.1.0";
    r.issue_date = "6 Dec 2026";
    r.channel = "";
    r.currency = "baht";
    r.baseline_ids = [];
    r.validated_horizon_years = 9;
    const found = errorsOf(r).join("|");
    for (const part of ["version must be", "issue_date", "channel is missing", "currency must be", "baseline_ids", "validated_horizon_years"]) expect(found).toContain(part);
    expect(checkForecast(null).ok).toBe(false);
    expect(checkForecast([]).ok).toBe(false);
  });

  it("rejects a source retrieved after the issue date", () => {
    const r = copy();
    r.sources[0].retrieved_on = "2027-01-01";
    expect(errorsOf(r).join("|")).toMatch(/retrieved after the issue date/);
  });

  it("derives period bounds", () => {
    expect(periodStart("2027-Q3")).toBe("2027-07-01");
    expect(periodEnd("2027-Q3")).toBe("2027-09-30");
    expect(periodStart("2027")).toBe("2027-01-01");
    expect(periodEnd("2027")).toBe("2027-12-31");
  });
});
