import { describe, expect, it } from "vitest";
import { RESEARCH_EDITION_AS_OF, webBackend } from "../../src/lib/backend.ts";
import type { ModuleQuery } from "../../src/lib/g3/index.ts";
import { MissingResearchPack } from "../../src/lib/research/reader.ts";
import type { WorkflowAction, WorkflowQuery } from "../../src/lib/workflow/integration.ts";
import { fixtureBase, productionDir, reader } from "./fixtures.ts";

const query: WorkflowQuery = { caseId: "WF005", period: {
  id: "fixture-review", startsOn: "2026-12-01", endsOn: "2026-12-31", capacity: 1,
} };

function backend(research = reader(productionDir)) {
  const values = new Map<string, unknown>();
  return webBackend(reader(fixtureBase), undefined, undefined, async () => { throw new Error("No sidecar"); }, (lane) => ({
    get: (key) => values.get(lane + key),
    set: (key, value) => { values.set(lane + key, structuredClone(value)); },
    remove: (key) => { values.delete(lane + key); },
  }), research);
}

describe("sealed workflow integration", () => {
  it("shares the selected case across scoped G3 views while keeping unrelated dossiers separate", async () => {
    const app = backend();
    const summary = await app.summary();
    const lane = { release: summary.release_id, cutoff: summary.cutoff, horizon: 24, territory: "TH",
      workflow: query } as const;
    const selected = (await app.workflow.read(query))!;
    expect((await app.dossier(query))?.header).toEqual(selected.header);
    expect(selected.header.caseId).toBe(query.caseId);
    expect(selected.header.packetSha256).not.toBe(selected.sourceBinding.packetSha256);
    expect(selected.search?.rows[0]).toMatchObject({ state: "NOT_RUN_QUERY", hitCount: null });
    expect(selected.bounds.map((row) => row.date)).toEqual([null, null]);
    for (const module of ["studio", "portfolio", "market", "regulatory", "patent", "fto"] as const) {
      const view = await app.g3.readModule({ ...lane, module });
      expect(view.workflow?.header, module).toEqual(selected.header);
    }
    const unrelated: ModuleQuery = { ...lane, module: "fto", drugId: "OTHER" };
    expect((await app.g3.readModule(unrelated)).workflow).toBeUndefined();
    expect(await app.workflow.read({ ...query, asOf: "2026-12-02" })).toBeNull();
    expect(await app.workflow.read({ caseId: "OTHER" })).toBeNull();
  });

  it("keeps rejected workflow writes out of history and routes referral, queue and memo actions", async () => {
    const app = backend();
    const view = (await app.workflow.read(query))!;
    const binding = view.handoff.binding;
    const submit = (pins: typeof binding): WorkflowAction => ({ action: "workflowReturn", payload: {
      binding: pins, reviewerId: "fixture-reviewer", reviewedOn: "2026-12-02",
      issues: view.handoff.issues.map(({ issueId }) => ({ issueId, disposition: "EVIDENCE_INCOMPLETE", openQuestionIds: [] })),
    } });
    expect(await app.workflow.runLocalAction(query, submit(view.sourceBinding))).toMatchObject({ ok: false });
    expect((await app.workflow.read(query))?.returns).toEqual([]);
    expect(await app.workflow.runLocalAction(query, submit(binding))).toMatchObject({ ok: true });
    expect((await app.workflow.read(query))?.returns).toHaveLength(1);
    const [issue, anchor] = [...view.queue!.active, ...view.queue!.deferred].map(({ id, binding }) => ({ id, binding }));
    const reorder = { action: "workflowReorder", payload: { issue, anchor, placement: "after",
      actor: "fixture-reviewer", reason: "Fixture deadline review", expectedHistoryLength: 0 } } as const;
    const [first, second] = await Promise.all([
      app.workflow.runLocalAction(query, reorder), app.workflow.runLocalAction(query, reorder),
    ]);
    expect(first.ok).toBe(true);
    expect(second).toMatchObject({ ok: false, errors: [{ code: "HISTORY_CHANGED" }] });
    expect((await app.workflow.read(query))?.queue?.overrideHistory).toHaveLength(1);
    expect(await app.workflow.runLocalAction(query, { action: "workflowReferral", payload: { binding, taskIds: ["be-schedule"] } }))
      .toMatchObject({ ok: true, data: { tasks: [{ id: "be-schedule", status: "OPEN" }] } });
    const memo = { action: "workflowMemo", payload: { binding, issuedOn: "2026-12-02", expectedVersion: null,
      decision: null, threshold: { en: "Review evidence", th: "ตรวจหลักฐาน" },
      reopeningTrigger: { en: "New evidence", th: "มีหลักฐานใหม่" } } } as const;
    expect(await app.workflow.runLocalAction(query, memo)).toMatchObject({ ok: true, data: { status: "CREATED" } });
    expect((await app.workflow.read({ ...query, memoVersion: 1 }))?.historicalMemo?.version).toBe(1);
  });

  it("reads pinned census counts and every England forecast qualifier through Backend.research", async () => {
    const app = backend();
    const baseDigest = (await app.summary()).manifest_sha256;
    const request = { asOf: RESEARCH_EDITION_AS_OF, baseDigest, binding: null };
    const pane = await app.research.read(request);
    const byId = new Map(pane.fields.map((field) => [field.id, field]));
    expect(byId.get("s6.synthetic_slots")?.value).toBe(36);
    expect(byId.get("s7.technical_grant_joins")?.value).toBe(57);
    expect(byId.get("s7b.quarantined_components")?.value).toBe(18);
    expect(byId.get("s7b.lockable_decisions")?.value).toBe(0);
    const england = new Map(pane.scopes.filter((scope) => scope.geography?.includes("England")).map((scope) => [scope.id, scope]));
    const forecasts = pane.fields.filter((field) => field.label === "forecast" && england.has(field.scopeId));
    expect(forecasts).toHaveLength(870);
    for (const field of forecasts) {
      const scope = england.get(field.scopeId)!;
      const text = [scope.endpoint, scope.eventPeriod, scope.exposure, scope.limitation].join(" ").toLowerCase();
      expect(text).toContain("current release");
      expect(text).toContain("community dispensing");
    }
    const absent = backend(async () => { throw new MissingResearchPack(); });
    expect((await absent.research.read(request)).state).toBe("unavailable");
    expect(await absent.workflow.read(query)).toBeNull();
  });

  it("reopens a funding memo in the same write as a changed annual plan", async () => {
    const app = backend();
    const view = (await app.workflow.read(query))!;
    const binding = view.handoff.binding;
    const trace = view.traces.find((row) => row.id === "wf005.scenario.base.2027.net_price_thb")!;
    const source = { owner: trace.source!.issuer, version: trace.source!.edition, traceId: trace.id, availableOn: view.header.cutoff! };
    const scenarios = ["base", "conservative", "delayed"].map((id) => ({ id, name: id }));
    const assumptions = scenarios.flatMap(({ id }) => [2027, 2028, 2029, 2030, 2031].map((year) => ({
      scenarioId: id, year, quantityUnit: "tablet", currency: "THB", share: 0.1, shareBasis: "AVAILABLE_PERIOD" as const,
      availableFraction: id === "delayed" && year === 2027 ? 0 : 1, marketPrice: 10, netPrice: 5, variableUnitCogs: 2,
      allocatedFixedCogs: 0, unitCostIncludesFixed: false, label: "assumption" as const, source,
    })));
    const proposal = { action: "workflowAnnual", payload: { binding, scenarios, assumptions, expectedMemoVersion: null } } as const;
    expect(await app.workflow.runLocalAction(query, proposal)).toMatchObject({ ok: true });
    const results = (await app.workflow.read(query))?.annual;
    if (!results?.ok) throw new Error("Missing simulated annual results");
    expect(results.data.rows).toHaveLength(15);
    expect(results.data.rows[10].market.quantity).toBe(results.data.rows[0].market.quantity);
    expect(results.data.rows[10].economics).toMatchObject({ companyQuantity: 0, revenue: 0, grossMargin: null });
    expect(await app.workflow.runLocalAction(query, { action: "workflowMemo", payload: {
      binding, issuedOn: "2026-12-02", expectedVersion: null,
      decision: { choice: "HOLD", rationale: { en: "Incomplete evidence", th: "หลักฐานยังไม่ครบ" } },
      threshold: { en: "Review evidence", th: "ตรวจหลักฐาน" }, reopeningTrigger: { en: "New input", th: "มีข้อมูลใหม่" },
    } })).toMatchObject({ ok: true });
    const changed: WorkflowAction = { action: "workflowAnnual", payload: { ...proposal.payload,
      assumptions: assumptions.map((row) => ({ ...row, netPrice: 6 })), expectedMemoVersion: 1 } };
    expect(await app.workflow.runLocalAction(query, changed)).toMatchObject({ ok: true });
    const latest = await app.workflow.read({ ...query, memoVersion: 1 });
    expect(latest?.memo?.value).toMatchObject({ version: 2, supersedes: 1, content: { decision: null } });
    expect(latest?.historicalMemo?.content.decision?.choice).toBe("HOLD");
    expect(await app.workflow.runLocalAction(query, changed)).toMatchObject({ ok: false, errors: [{ code: "HISTORY_CONFLICT" }] });
  });
});
