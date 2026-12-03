import { beforeAll, describe, expect, it } from "vitest";
import { annualEconomicsMatch, buildFirstSaleBounds, calculateAnnualScenarios,
  type AnnualEconomics, type AnnualScenarioInput, type FirstSaleInput } from "../../../src/lib/workflow/bounds.ts";
import { buildFilingChecklist } from "../../../src/lib/workflow/filing.ts";
import { buildHandoffPacket, type HandoffInput, type HandoffPacket } from "../../../src/lib/workflow/handoff.ts";
import { bindSpec, sealSpec, type SpecHeader } from "../../../src/lib/workflow/spec.ts";
import fixture from "./cases.fixture.json";

let packet: HandoffPacket;
let current: SpecHeader;
beforeAll(async () => {
  const spec = await sealSpec(fixture.spec);
  const built = await buildHandoffPacket({ ...fixture.handoff, spec,
    scopes: fixture.handoff.scopes as HandoffInput["scopes"] }, spec, null);
  if (!built) throw new Error("Expected a fixture handoff packet.");
  packet = built;
  const header = bindSpec(spec, packet.binding);
  if (!header) throw new Error("Expected a fixture spec header.");
  current = header;
});

function firstSale() {
  function withBinding(rows: typeof fixture.firstSale.dependencies.earliest) {
    return Object.fromEntries(Object.entries(rows).map(([kind, row]) => [kind, { ...row, binding: packet.binding }]));
  }
  return { binding: packet.binding, horizonEnd: fixture.firstSale.horizonEnd, dependencies: {
    earliest: withBinding(structuredClone(fixture.firstSale.dependencies.earliest)),
    later: withBinding(structuredClone(fixture.firstSale.dependencies.later)),
  } };
}

const filing = () => buildFilingChecklist(packet.binding, current, {
  "be-schedule": "2028-01-01", "filing-path": "2028-01-02",
});
const bounds = (input: ReturnType<typeof firstSale>) =>
  buildFirstSaleBounds(input as FirstSaleInput, current, filing(), packet);

const dependencies = [["be", "BE", "be-schedule"], ["filing", "RA", "filing-path"],
  ["supply", "SUPPLY", null], ["tender", "PROCUREMENT", null], ["legal", "COUNSEL", "TH/sale"]] as const;

describe("P07 conditional first-sale bounds", () => {
  it("uses the two supplied tender dates with five dated, traceable gates each", () => {
    const result = bounds(firstSale());
    expect(result.map(({ kind, state, label, date }) => [kind, state, label, date])).toEqual([
      ["earliest", "CONDITIONAL", "scenario", fixture.expectedBounds[0]],
      ["later", "CONDITIONAL", "scenario", fixture.expectedBounds[1]],
    ]);
    for (const bound of result) {
      expect(bound.dependencies.map(({ kind, owner, relatedId }) => [kind, owner, relatedId])).toEqual(dependencies);
      for (const dependency of bound.dependencies) {
        const { date, label, source } = fixture.firstSale.dependencies[bound.kind][dependency.kind];
        expect(dependency).toMatchObject({ date, label, source, reason: null });
      }
    }
  });

  it.each(dependencies)("withholds the affected bound when %s is removed or invalidated", (kind, owner, relatedId) => {
    const input = firstSale();
    delete input.dependencies.earliest[kind];
    input.dependencies.later[kind].status = "INVALIDATED";
    const [early, late] = bounds(input);
    expect(early).toMatchObject({ date: null, state: "UNKNOWN" });
    expect(late).toMatchObject({ date: null, state: "UNKNOWN" });
    expect(early.dependencies.find((row) => row.kind === kind)).toEqual({ kind, owner, relatedId,
      date: null, label: null, source: null, reason: "MISSING_INPUT" });
    expect(late.dependencies.find((row) => row.kind === kind)?.reason).toBe("INVALID_INPUT");
    expect(bounds({ ...input, dependencies: { ...input.dependencies, later: firstSale().dependencies.later } })[1].date)
      .toBe(fixture.expectedBounds[1]);
  });

  it("requires the current filing checklist and sale issue as context", () => {
    const input = firstSale() as FirstSaleInput;
    const result = buildFirstSaleBounds(input, current, null, { ...packet, issues: [] });
    expect(result[0].dependencies.map(({ reason }) => reason)).toEqual([
      "FILING_CONTEXT_UNAVAILABLE", "FILING_CONTEXT_UNAVAILABLE", null, null, "HANDOFF_CONTEXT_UNAVAILABLE",
    ]);
    const second = buildFirstSaleBounds(input, current, filing(), null);
    expect(second[0].dependencies.find(({ kind }) => kind === "legal")).toMatchObject({ owner: "COUNSEL",
      date: null, reason: "HANDOFF_CONTEXT_UNAVAILABLE" });
  });

  it("rejects a stale milestone and withholds future evidence and proxy inputs", () => {
    const input = firstSale();
    input.dependencies.earliest.supply.binding = { ...packet.binding, packetSha256: "b".repeat(64) };
    input.dependencies.earliest.be.source.availableOn = "2028-01-01";
    input.dependencies.earliest.filing.basis = "FOREIGN_APPROVAL";
    input.dependencies.earliest.legal.basis = "LISTED_EXPIRY";
    expect(bounds(input)[0].dependencies.map(({ reason }) => reason))
      .toEqual(["INVALID_INPUT", "INVALID_INPUT", "STALE_BINDING", null, "INVALID_INPUT"]);
    const stale = buildFirstSaleBounds(firstSale() as FirstSaleInput, { ...current, packetSha256: "b".repeat(64) }, filing(), packet);
    expect(stale.every((bound) => bound.date === null && bound.dependencies.every((row) => row.reason === "STALE_BINDING"))).toBe(true);
  });

  it("keeps expired and out-of-horizon tender dates unknown", () => {
    const input = firstSale();
    input.dependencies.earliest.tender.date = "2027-12-30";
    input.dependencies.later.tender.date = "2030-01-02";
    expect(bounds(input).map((bound) => bound.dependencies.find(({ kind }) => kind === "tender")?.reason))
      .toEqual(["OUTSIDE_HORIZON", "OUTSIDE_HORIZON"]);
  });

  it("requires a feasible tender and suppresses a reversed later bound", () => {
    const input = firstSale();
    input.dependencies.earliest.supply.date = "2028-07-02";
    expect(bounds(input)[0].dependencies[3].reason).toBe("TENDER_BEFORE_READINESS");
    input.dependencies.earliest = firstSale().dependencies.later;
    input.dependencies.later = firstSale().dependencies.earliest;
    expect(bounds(input)[1].dependencies[3].reason).toBe("REVERSED_BOUNDS");
  });
});

const annual = () => ({ ...structuredClone(fixture.annual), binding: packet.binding });
const calculate = (data = annual()) => calculateAnnualScenarios(data as AnnualScenarioInput, fixture.scope, current);
const rows = (data = annual()) => {
  const result = calculate(data);
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.data.rows;
};

describe("P08 five annual rows per scenario", () => {
  it("matches all 15 shared fixture rows and preserves four provenance labels", () => {
    const actual = rows();
    expect(actual).toHaveLength(15);
    expect(actual.map(({ assumption }) => assumption)).toEqual(fixture.annual.assumptions);
    expect(actual.map(({ market }) => market)).toEqual(Array.from({ length: 3 }, () => fixture.annual.market).flat());
    for (const [index, row] of actual.entries()) {
      const expected = { label: "simulated", ...Object.fromEntries(fixture.economicsColumns.map((key, column) =>
        [key, fixture.expectedEconomics[index][column]])) } as AnnualEconomics;
      expect(annualEconomicsMatch(expected, row.economics)).toBe(true);
    }
  });

  it("preserves channel demand when delayed and isolates net firm price from market price", () => {
    const input = annual();
    input.assumptions[5].availableFraction = 0;
    input.assumptions[6].netPrice = 4;
    const actual = rows(input);
    expect(actual[5].market).toEqual(fixture.annual.market[0]);
    expect(actual[5].economics).toMatchObject({ marketValue: 4000, companyQuantity: 0, revenue: 0,
      cogs: 10, grossMargin: null, grossMarginReason: "ZERO_REVENUE" });
    expect(actual[6].market).toEqual(fixture.annual.market[1]);
    expect(actual[6].economics).toMatchObject({ marketValue: 4800, revenue: 960, cogs: 250, grossProfit: 710 });
    expect(actual[6].economics.grossMargin).toBeCloseTo(710 / 960, 12);
  });

  const badInputs: [string, (input: ReturnType<typeof annual>) => void, string][] = [
    ["duplicate scenario", (input) => { input.scenarios[1].id = input.scenarios[0].id; }, "INVALID_SCENARIO"],
    ["duplicate market year", (input) => { input.market.push(input.market[0]); }, "DUPLICATE_QUANTITY"],
    ["absent market year", (input) => { input.market.pop(); }, "MISSING_QUANTITY"],
    ["duplicate annual key", (input) => { input.assumptions.push(input.assumptions[0]); }, "DUPLICATE_ASSUMPTION"],
    ["absent annual key", (input) => { input.assumptions.pop(); }, "MISSING_ASSUMPTION"],
    ["unprescribed quantity unit", (input) => { input.market[0].quantityUnit = "pack"; }, "UNIT_MISMATCH"],
    ["unprescribed assumption unit", (input) => { input.assumptions[0].quantityUnit = "pack"; }, "UNIT_MISMATCH"],
    ["unprescribed currency", (input) => { input.assumptions[0].currency = "USD"; }, "CURRENCY_MISMATCH"],
    ["impossible assumption date", (input) => { input.assumptions[0].source.availableOn = "2027-02-29"; }, "INVALID_ASSUMPTION"],
    ["future assumption date", (input) => { input.assumptions[0].source.availableOn = "2028-01-01"; }, "INVALID_ASSUMPTION"],
    ["wrong quantity label", (input) => { input.market[0].label = "assumption"; }, "INVALID_QUANTITY"],
    ["wrong assumption label", (input) => { input.assumptions[0].label = "observed"; }, "INVALID_ASSUMPTION"],
    ["nonfinite quantity", (input) => { input.market[0].quantity = Infinity; }, "INVALID_QUANTITY"],
    ["nonfinite cost", (input) => { input.assumptions[0].variableUnitCogs = NaN; }, "INVALID_ASSUMPTION"],
    ["nonfinite result", (input) => { input.assumptions[0].marketPrice = Number.MAX_VALUE; }, "NONFINITE_ECONOMICS"],
    ["double counted fixed cost", (input) => { input.assumptions[0].unitCostIncludesFixed = true; }, "DOUBLE_COUNTED_FIXED_COST"],
    ["double counted availability", (input) => { input.assumptions[0].shareBasis = "ANNUAL_EFFECTIVE"; }, "INVALID_SHARE_BASIS"],
  ];
  it.each(badInputs)("rejects %s", (_name, edit, code) => {
    const input = annual();
    edit(input);
    expect(calculate(input)).toMatchObject({ ok: false, error: { code } });
  });

  it("uses relative and absolute tolerance without equating missing and zero", () => {
    const expected = { ...rows()[0].economics, marketValue: 1e9 };
    expect(annualEconomicsMatch(expected, { ...expected, marketValue: 1e9 + 0.5, revenue: 5e-7 })).toBe(true);
    expect(annualEconomicsMatch(expected, { ...expected, marketValue: 1e9 + 2 })).toBe(false);
    expect(annualEconomicsMatch(expected, { ...expected, revenue: 2e-6 })).toBe(false);
    expect(annualEconomicsMatch(expected, { ...expected, grossMargin: 0 })).toBe(false);
    expect(annualEconomicsMatch(expected, { ...expected, grossMarginReason: null })).toBe(false);
    expect(annualEconomicsMatch(expected, { ...expected, cogs: Infinity })).toBe(false);
  });
});
