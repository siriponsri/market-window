import { afterEach, describe, expect, it, vi } from "vitest";
import { mockIPC } from "@tauri-apps/api/mocks";
import { createBackend, webBackend } from "../../src/lib/backend.ts";
import { MissingResearchPack, readResearch } from "../../src/lib/research/reader.ts";
import type { Binding, Pane, ResearchQuery } from "../../src/lib/research/index.ts";
import { fixture, fixtureBase, installedPins, productionDir, reader, releaseQuery } from "./fixtures.ts";

const byId = (pane: Pane, id: string) => pane.fields.find((row) => row.id === id)!;
const example = async (change?: Parameters<typeof fixture>[0]) => {
  const { read, pin, query } = fixture(change);
  return readResearch(read, pin, query, query.baseDigest);
};

afterEach(() => vi.unstubAllGlobals());

describe("research release fixture", () => {
  it.each([
    ["observed_zero", "observed", 0],
    ["diag_forecast", "forecast", 100],
    ["synthetic_forecast", "scenario", 100],
    ["assigned_review", "human-pending", "Verify the fictional tablet."],
    ["assumed", "scenario", 5],
    ["derived", "UNVERIFIED", null],
    ["missing", "UNVERIFIED", null],
    ["complete_official", "forecast", 101],
    ["incomplete_official", "UNVERIFIED", null],
    ["future_projection_issue", "UNVERIFIED", null],
  ])("classifies %s after admission", async (id, label, value) => {
    expect(byId(await example(), "fixture." + id)).toMatchObject({ value, label });
  });

  it("preserves zero, unknown, unmeasured, unrun and excluded independently", async () => {
    const pane = await example();
    expect(byId(pane, "fixture.observed_zero")).toMatchObject({ value: 0, status: null, reason: null });
    expect(byId(pane, "fixture.unknown_null")).toMatchObject({ value: null, status: "BLOCKED", originalState: "NOT_ESTIMABLE" });
    expect(byId(pane, "fixture.not_measured")).toMatchObject({ value: null, status: null, originalState: "NOT_MEASURED" });
    expect(byId(pane, "fixture.assigned_review")).toMatchObject({ status: "NOT_RUN", originalState: "NOT_REVIEWED" });
    expect(byId(pane, "fixture.excluded")).toMatchObject({ value: null, status: "EXCLUDED", originalState: "EXCLUDED" });
  });

  it.each([
    ["missing_source_locator", "exact source locator"],
    ["missing_receipt_locator", "exact receipt locator"],
    ["missing_receipt", "receipt is missing"],
    ["tampered_source", "source is missing"],
    ["tampered_receipt", "receipt is missing"],
    ["unknown_enum", "outside the reviewed projection"],
    ["unknown_status", "outside the reviewed projection"],
    ["denied_synthetic", "outside the public admission boundary"],
    ["out_of_inventory", "outside the reviewed projection"],
  ])("withholds %s with a public reason", async (id, reason) => {
    const pane = await example();
    const field = byId(pane, "fixture." + id);
    expect(field).toMatchObject({ value: null, label: "UNVERIFIED", reason: expect.stringContaining(reason), owner: null });
    expect(pane.traces.find((trace) => trace.id === field.traceId)).toMatchObject({ source: null, receipt: null });
    expect(JSON.stringify(pane)).not.toContain("FIXTURE_DENIED_RAW_VALUE");
  });

  it.each(["caseId", "specId", "version", "specSha256", "packetSha256"])("withholds case values when the sealed %s changes", async (key) => {
    const pane = await example((bundle) => {
      bundle.query.binding![key as keyof Binding] = key.endsWith("256") ? "f".repeat(64) : "FIXTURE-CHANGED";
    });
    expect(pane).toMatchObject({ header: null, bindingState: "STALE" });
    expect(byId(pane, "fixture.case_forecast")).toMatchObject({ value: null, originalState: "STALE" });
    expect(byId(pane, "fixture.observed_zero").value).toBe(0);
    expect(pane.scopes.find((scope) => scope.kind === "case")).toMatchObject({ geography: null, exposure: "STALE" });
  });

  it("retains both exact locators and full pins for verified support", async () => {
    const pane = await example();
    expect(pane).toMatchObject({ bindingState: "current", header: { binding: { caseId: "FIXTURE-CASE" } } });
    expect(pane.traces.find((trace) => trace.id === "fixture.observed_zero")).toMatchObject({
      source: { locator: "json:/sample", sha256: "a".repeat(64) },
      receipt: { locator: "lines:1-2", sha256: "b".repeat(64) }, snapshot: "2026-12-03",
    });
  });

  it("withholds a matching header when a required case leaf loses support", async () => {
    const pane = await example((bundle) => {
      bundle.document.fields.find((row) => row.id === "fixture.case_forecast")!.source.locator = "";
    });
    expect(pane).toMatchObject({ bindingState: "STALE", header: null });
    expect(byId(pane, "fixture.case_forecast").value).toBeNull();
  });

  it("keeps general mode and cutoff filtering free of future and case content", async () => {
    const pane = await example((bundle) => { bundle.query.binding = null; });
    const payload = JSON.stringify(pane);
    expect(pane.bindingState).toBe("general");
    expect(payload).not.toContain("fixture.case");
    expect(pane.fields.map((row) => row.id)).not.toContain("fixture.future");
    expect(pane.scopes.map((scope) => scope.id)).not.toContain("fixture.future");
    expect(pane.traces.map((trace) => trace.id)).not.toContain("fixture.future");
    expect(payload).not.toContain("future-source");
    const later = await example((bundle) => { bundle.query.asOf = "2026-12-04"; });
    expect(byId(later, "fixture.future").value).toBe(923);
  });

  it("distinguishes an absent optional edition from a missing required member", async () => {
    const { query, pin, files, read } = fixture();
    const unavailable = await readResearch(async () => { throw new MissingResearchPack(); }, pin, query, query.baseDigest);
    expect(unavailable).toMatchObject({ state: "unavailable", fields: [], traces: [] });
    files.delete("receipts.json");
    expect(await readResearch(read, pin, query, query.baseDigest)).toMatchObject({ state: "incompatible", fields: [] });
  });

  it.each(["manifest.json", "sources.json", "receipts.json", "NOTICE"])("rejects altered sealed bytes for %s", async (name) => {
    const { files, pin, query, read } = fixture();
    const bytes = files.get(name)!;
    files.set(name, Buffer.concat([bytes, Buffer.from(" ")]));
    expect(await readResearch(read, pin, query, query.baseDigest)).toMatchObject({ state: "incompatible", fields: [] });
  });

  it("requires compatible active base and valid date", async () => {
    const { query, pin, read } = fixture();
    expect((await readResearch(read, pin, query, "f".repeat(64))).state).toBe("incompatible");
    expect((await readResearch(read, pin, { ...query, asOf: "2026-02-30" }, query.baseDigest)).state).toBe("incompatible");
  });
});

describe("sealed research edition", () => {
  const read = (binding: ResearchQuery["binding"] = null) => readResearch(
    reader(productionDir), installedPins.research, { ...releaseQuery, binding }, releaseQuery.baseDigest,
  );

  it("preserves the exact, rounded S3 contrast and describes the diagnostic scope", async () => {
    const pane = await read();
    const entries = ["pairs", "origins", "ingredient_clusters", "difference", "interval95_lower", "interval95_upper"];
    expect(entries.map((id) => byId(pane, "s3.paired." + id).value)).toEqual([304, 8, 38, -1252967, -2113051, -660704]);
    expect(byId(pane, "s3.paired.difference")).toMatchObject({ label: "forecast", unit: "tablets", originalState: "REVISED_HISTORY_DIAGNOSTIC" });
    expect(byId(pane, "s3.audit.forecast_refits")).toMatchObject({ label: "observed", value: 0 });
    expect(byId(pane, "s3.target.vintage").value).toBe("CURRENT_RELEASE");
    const scope = pane.scopes.find((scope) => scope.id === "s3.paired")!;
    expect(scope.geography).toBe("England");
    expect(scope.limitation).toContain("difference in absolute tablet error");
    expect(byId(pane, "s3.arm.timesfm_2_0_500m.execution").status).toBe("NOT_RUN");
    expect(byId(pane, "s3.timesfm_cpu.1.paired_with_actual").value).toBe(304);
  });

  it("keeps the blocked W14 primary zero pairs and null estimate separate", async () => {
    const pane = await read();
    expect(byId(pane, "w14.primary.admitted_pairs")).toMatchObject({ value: 0, label: "observed" });
    expect(byId(pane, "w14.primary.estimate")).toMatchObject({
      value: null, label: "UNVERIFIED", status: "BLOCKED", originalState: "NOT_ESTIMABLE", reason: "NO_ADMITTED_MATURE_ARM_PAIRS",
    });
  });

  it("copies all three S5 grant counts and keeps claims, term and status unrun", async () => {
    const pane = await read();
    expect(byId(pane, "s5.coverage_end").value).toBe("2025-12-30");
    for (const [name, count] of [["amlodipine", 83], ["atorvastatin", 70], ["metformin", 172]]) {
      expect(byId(pane, "s5." + name + ".grant_count")).toMatchObject({ value: count, label: "observed" });
      for (const key of ["claims", "term", "status"]) {
        expect(byId(pane, "s5." + name + ".review." + key)).toMatchObject({ label: "human-pending", status: "NOT_RUN" });
      }
    }
  });

  it("keeps S1 scoped and S2 admission generations distinct", async () => {
    const pane = await read();
    expect(byId(pane, "s1.nhso.missing_months").value).toBe("2023-03 and every month from 2024-01 through 2024-12.");
    expect(byId(pane, "s1.thai.launch_year_units")).toMatchObject({ value: null, status: "BLOCKED" });
    expect(byId(pane, "s1.nhso.physical_unit").value).toBeNull();
    expect(byId(pane, "s2.admitted_documents").value).toBe(0);
    expect(["admitted_documents", "admitted_passages", "ranked_queries", "own_citation_top_10"]
      .map((key) => byId(pane, "s2b." + key).value)).toEqual([1250, 160567, 5, 3]);
    expect(byId(pane, "s2b.independent_evaluation").status).toBe("NOT_RUN");
  });

  it("binds WF005 to both pins and keeps all forecast-shaped fixture values synthetic", async () => {
    const pane = await read(releaseQuery.binding);
    expect(pane).toMatchObject({ bindingState: "current", header: { binding: releaseQuery.binding, missingOwners: { formulation: "R_AND_D" } } });
    expect(byId(pane, "wf005.legal_clearance_issued")).toMatchObject({ value: false, label: "scenario" });
    expect(byId(pane, "wf005.forecast.2027.point")).toMatchObject({ label: "scenario", originalState: "SIMULATION" });
    expect(byId(pane, "wf005.spec.formulation")).toMatchObject({ label: "UNVERIFIED", owner: "R_AND_D" });
    expect(byId(pane, "wf005.search.live_count")).toMatchObject({ status: "NOT_RUN", value: null });
    expect(byId(pane, "wf005.issue.provide_spec_field").label).toBe("human-pending");
  });

  it("wires the Web API to the active base and sealed research reader", async () => {
    const backend = webBackend(reader(fixtureBase), undefined, undefined, undefined, undefined, reader(productionDir));
    expect((await backend.summary()).manifest_sha256).toBe(releaseQuery.baseDigest);
    const pane = await backend.research.read({ ...releaseQuery, binding: null });
    expect(byId(pane, "s3.paired.pairs").value).toBe(304);
  });

  it("routes the Desktop API through research_read", async () => {
    vi.stubGlobal("window", {});
    const ipc = vi.fn(() => ({ state: "available" }));
    mockIPC(ipc);
    await createBackend().research.read(releaseQuery);
    expect(ipc).toHaveBeenCalledWith("research_read", { query: releaseQuery });
  });
});
