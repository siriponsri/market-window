import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import type { LaneContext, ModuleQuery } from "../../../src/lib/g3/index.ts";
import { adapter } from "../../../src/lib/g3/b/index.ts";

const context: LaneContext = {
  edition: { id: "mw-g3-b/3", asOf: "2026-12-20", baseDigest: "fixture-base" },
  members: { "modules.json": JSON.parse(readFileSync(
    new URL("../../../../data-pack/g3/b/modules.json", import.meta.url), "utf-8")) },
};
const scope = { drugId: "FICTIONAL SAMPLE 1", territory: "ALL", cutoff: "2026-12-20",
  release: "fixture-base", horizon: 24 } as const;
const read = (module: ModuleQuery["module"], filters: Partial<ModuleQuery> = {}) =>
  adapter.readModule({ ...scope, module, ...filters }, context);

describe("G3B fixture projection", () => {
  test("preserves award allocation and gaps with distinct denominators", async () => {
    const view = await read("market");
    const row = (id: string) => view.rows.find(item => item.id === id);
    expect(view.rows.filter(item => item.measure === "awards")).toHaveLength(2);
    expect(row("egp:2568:FIC-001:FIC-C1:1")).toMatchObject({
      duplicateCount: 1, value: 1000, itemPrice: "10.00", quantity: 100, pack: "10 tablets", currency: "THB",
    });
    expect(row("egp:2568:FIC-002:FIC-C2:")).toMatchObject({
      allocation: "tender", tenderValue: 9000, itemPrice: null, value: null,
    });
    expect(row("cms:FFSU:prescriptions:2025-Q2")).toMatchObject({ coverage: "suppressed", value: null });
    expect(row("cms:FFSU:prescriptions:2025-Q3")).toMatchObject({ coverage: "missing-quarter", value: null });
    expect(row("cms:FFSU:prescriptions:2025-Q4")).toMatchObject({ coverage: "reported", value: 0 });
    expect(row("cms:MCOU:prescriptions:2025-Q4")).toMatchObject({ coverage: "reported", value: 111 });
    expect(row("cms:FFSU:prescriptions:2026-Q1")).toMatchObject({
      coverage: "after-observation", lastObservation: "2025-Q4", value: null,
    });
    expect(row("fixture:cms:unavailable")).toMatchObject({
      period: "2026-Q2", coverage: "source-unavailable", value: null,
      sourceRefs: [expect.objectContaining({ coverageState: "SOURCE-UNAVAILABLE", synthetic: true })],
    });
    expect(row("cms:FFSU:prescriptions:2025-Q2")?.sourceRefs).toEqual([
      expect.objectContaining({ coverageState: "NOT_RUN", synthetic: true }),
    ]);
    const earlier = await read("market", { cutoff: "2026-06-29" });
    expect(earlier.rows.some(item => item.id === "fixture:cms:unavailable")).toBe(false);
    expect(view.counts).toBeUndefined();
    expect(Object.keys(view.units).sort()).toEqual(["awards", "prescriptions", "prevalence", "reimbursement", "shortage"]);
    expect(view.rows.every(item => !Object.hasOwn(item, "revenue"))).toBe(true);
  });

  test("preserves strengths, distinct original roles and unconfirmed aliases", async () => {
    const view = await read("competitor", { territory: "SG" });
    expect(view.counts).toEqual({
      presentations: 2, holder: 1, manufacturer: 2, sponsor: 1, applicant: 1, "recorded-assignee": 1,
    });
    expect((await read("competitor", { territory: "US" })).counts).toEqual({
      presentations: 0, holder: 0, manufacturer: 0, sponsor: 0, applicant: 0, "recorded-assignee": 0,
    });
    const products = view.rows.filter(row => row.kind === "presentation");
    expect(products.map(row => [row.strength, row.launchDate])).toEqual([["10 mg", null], ["20 mg", null]]);
    expect(view.rows.filter(row => row.role === "holder")).toEqual([expect.objectContaining({
      originalName: "Fictional Meridian Pharma Ltd", presentationIds: ["sg-demo-10", "sg-demo-20"],
    })]);
    expect(view.rows.filter(row => row.role === "manufacturer")).toHaveLength(2);
    expect(view.rows.filter(row => row.role === "applicant")).toHaveLength(1);
    expect(view.rows.filter(row => row.role === "recorded-assignee")).toHaveLength(1);
    expect(view.rows.filter(row => row.kind === "pipeline-lead")).toEqual([expect.objectContaining({
      role: "sponsor", trialId: "FIC-TRIAL-1",
    })]);
    expect(view.rows.find(row => row.kind === "alias-proposal")).toMatchObject({ status: "unconfirmed" });
    expect(view.openTasks).toEqual([expect.objectContaining({ rowId: "alias:1" })]);
  });

  test("scopes evidence and exports draft with unresolved national tasks", async () => {
    const view = await read("regulatory");
    expect(view.rows.map(row => [row.country, row.authority, row.status])).toEqual([
      ["US", "FDA", "draft"], ["SG", "HSA", "registered"], ["TH", "Thai FDA", "candidate"],
      ["ASEAN", "ASEAN", "regional-guidance"],
    ]);
    for (const row of view.rows) expect(row).toMatchObject({ edition: expect.any(String), form: "Tablet", route: "Oral" });
    const thai = await read("regulatory", { territory: "TH" });
    expect(thai.rows).toEqual([expect.objectContaining({
      id: "th-demo-candidate", registrationStatus: null, beWaiverStatus: null,
    })]);
    expect(thai.sources.map(source => source.locator)).toEqual(["/regulatory/2"]);
    expect(thai.openTasks).toHaveLength(1);
    const result = await adapter.runLocalAction!({
      module: "regulatory", action: "exportReferral",
      payload: { ...scope, contactEmail: "G3B_PRIVATE_SENTINEL", rows: [{ status: "final" }] },
    }, context, { get: () => undefined, set: () => { throw new Error("unexpected mutation"); }, remove: () => {} });
    expect(result).toMatchObject({ ok: true, data: { rows: [
      expect.objectContaining({ country: "US", status: "draft" }),
      expect.objectContaining({ country: "SG", status: "registered" }),
      expect.objectContaining({ country: "TH", registrationStatus: null, beWaiverStatus: null }),
      expect.objectContaining({ country: "ASEAN", nationalAdoptionStatus: null }),
    ] } });
    expect(JSON.stringify(result)).not.toContain("G3B_PRIVATE_SENTINEL");
  });

  test("keeps future or unknown identity evidence out of rows, sources and tasks", async () => {
    for (const filters of [{ cutoff: "2014-01-01" }, { drugId: "UNKNOWN" }]) {
      expect(await read("regulatory", filters)).toMatchObject({
        status: "unavailable", rows: [], sources: [], openTasks: [],
      });
    }
  });
});

test("admitted HSA evidence stays dated and territorial", async () => {
  const captures = JSON.parse(readFileSync(
    new URL("../../../../data-pack/g3/b/captured-observations.json", import.meta.url), "utf-8"));
  const installed = { ...context, members: { ...context.members, "captured-observations.json": captures } };
  const query = { ...scope, drugId: "U:N0F8P22L1P", module: "regulatory", territory: "SG" } as const;
  const current = await adapter.readModule(query, installed);
  expect(current.rows).toEqual([expect.objectContaining({ id: "hsa:SIN08998P", status: "registered" })]);
  expect(current.sources).toEqual([
    expect.objectContaining({ sourceId: "hsa", locator: "/result/records/479", coverageState: "CAPTURED-SCOPED",
      license: "Singapore Open Data Licence 1.0", termsUrl: "https://data.gov.sg/open-data-licence",
      issuer: "Singapore Health Sciences Authority", capturedAt: expect.any(String) }),
    expect.objectContaining({ sourceId: "hsa-catalogue-coverage", coverageState: "CAPTURED-SCOPED", issuer: "Market Window" }),
  ]);
  expect(current.sources[1]).not.toHaveProperty("capturedAt");
  const exportResult = await adapter.runLocalAction({
    module: "regulatory", action: "exportReferral", payload: query,
  }, installed);
  expect(exportResult).toMatchObject({ ok: true, data: { sources: current.sources } });
  expect((await adapter.readModule({ ...query, cutoff: "2026-11-29" }, installed)).sources).toEqual([]);
});
