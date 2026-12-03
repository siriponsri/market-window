import type { Field, Pane, Trace } from "../research/contract.ts";
import { buildFirstSaleBounds, calculateAnnualScenarios, type AnnualScenarioInput,
  type AnnualScenarioResult, type FirstSaleInput, type ScenarioScope } from "./bounds.ts";
import { buildFilingChecklist } from "./filing.ts";
import { buildHandoffPacket, validateHandoffReturn, type HandoffReturn } from "./handoff.ts";
import { findCaseBlocker, reviseFundingMemo, type FundingMemoEdition, type MemoInput, type ReceiptedBlocker } from "./memo.ts";
import { buildReviewQueue, reorderReviewQueue, type IssueSchedule, type ReviewOverride, type ReviewPeriod, type ReorderRequest } from "./queue.ts";
import { readSearchRecord, type SearchRow } from "./search.ts";
import { bindArtifact, bindSpec, bindingState, projectArtifact, projectSealedSpec, type Binding } from "./spec.ts";

export interface WorkflowQuery {
  caseId: string;
  asOf?: string;
  period?: ReviewPeriod;
  schedule?: { binding: Binding; issues: IssueSchedule[] };
  filingPlan?: { binding: Binding; dueDates: Record<string, string> };
  memoVersion?: number;
}

export type WorkflowAction =
  | { action: "workflowReturn"; payload: HandoffReturn }
  | { action: "workflowReorder"; payload: Omit<ReorderRequest, "at"> }
  | { action: "workflowAnnual"; payload: AnnualPlan & { expectedMemoVersion: number | null } }
  | { action: "workflowReferral"; payload: { binding: Binding; taskIds: string[] } }
  | { action: "workflowMemo"; payload: Omit<MemoInput, "firstSale" | "annual"> };

type AnnualPlan = Pick<AnnualScenarioInput, "binding" | "scenarios" | "assumptions">;

export interface WorkflowRecords {
  returns: HandoffReturn[];
  overrides: Record<string, ReviewOverride[]>;
  annual: AnnualPlan | null;
  memos: FundingMemoEdition[];
}

export const emptyWorkflowRecords = (): WorkflowRecords => ({ returns: [], overrides: {}, annual: null, memos: [] });

export async function projectWorkflow(pane: Pane, pin: string, query: WorkflowQuery, records: WorkflowRecords) {
  const source = pane.header;
  if (query.caseId !== "WF005" || source?.binding.caseId !== query.caseId || pane.bindingState !== "current" ||
      !source.cutoff || source.jurisdiction !== "TH" || !source.channel) return null;
  const traces = new Map(pane.traces.filter((t) => t.source && t.receipt).map((t) => [t.id, t]));
  const fields = new Map(pane.fields.filter((f) => f.id.startsWith("wf005.") && traces.has(f.traceId)).map((f) => [f.id, f]));
  const specValue = (name: string) => {
    const value = fields.get("wf005.spec." + name)?.value;
    return typeof value === "string" ? value : null;
  };
  const spec = projectSealedSpec(source.binding, { jurisdiction: source.jurisdiction, channel: source.channel, cutoff: source.cutoff,
    presentation: { ingredient: specValue("ingredient"), strength: specValue("strength"),
      dosageForm: specValue("dosage_form"), route: specValue("route") } });
  const searchField = fields.get("wf005.search.live_count");
  const searchTrace = searchField && traces.get(searchField.traceId);
  const searchRow: SearchRow | null = searchField?.originalState === "NOT_RUN" && searchTrace?.source ? {
    id: searchField.id, sourceId: searchTrace.source.id, market: "TH", state: "NOT_RUN_QUERY",
    corpusSnapshot: null, coverageEnd: null, executedOn: null, queryTerms: null, filters: null, indexEdition: null,
    depth: null, hitCount: null, hitUnit: null, reason: searchField.reason, traceIds: [searchTrace.id],
  } : null;
  const searchRecords = searchRow ? [{ caseId: query.caseId, rows: [searchRow] }] : [];
  // This demo declares review activities. The sealed projection admits no candidate claim spans or register facts.
  const handoff = await buildHandoffPacket({ spec, evidenceSha256: pin, asOf: source.cutoff, scopes:
    ["sale", "filing"].map((activity) => ({ jurisdiction: "TH", activity, specFields: [
      "presentation.ingredient", "presentation.strength", "presentation.dosageForm", "presentation.route",
    ], candidates: [] })) }, spec, searchRecords);
  const header = handoff && bindSpec(spec, handoff.binding);
  if (!handoff || !header) return null;
  const binding = handoff.binding;
  const filing = buildFilingChecklist(binding, header, query.filingPlan &&
    bindingState(query.filingPlan.binding, header) === "current" ? query.filingPlan.dueDates : {});
  const firstSale: FirstSaleInput = { binding, horizonEnd: "2031-12-31", dependencies: {} };
  const schedules = query.schedule && bindingState(query.schedule.binding, header) === "current" ? query.schedule.issues : [];
  const cases = [{ packet: handoff, currentBinding: binding, schedules }];
  const history = query.period && Object.hasOwn(records.overrides, query.period.id) ? records.overrides[query.period.id] : [];
  let queue = null;
  if (query.period) {
    try {
      queue = buildReviewQueue(query.period, cases, history);
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
    }
  }
  const scope: ScenarioScope = { startYear: 2027, quantityUnit: "tablet", currency: "THB" };
  const market: AnnualScenarioInput["market"][number][] = [];
  for (let year = scope.startYear; year < scope.startYear + 5; year++) {
    const field = fields.get(`wf005.forecast.${year}.point`);
    const trace = field && traces.get(field.traceId);
    if (field?.label === "scenario" && typeof field.value === "number" && trace?.source) {
      market.push({ year, quantity: field.value, quantityUnit: scope.quantityUnit, label: "forecast",
        source: { owner: trace.source.issuer, version: trace.source.edition, traceId: trace.id, availableOn: source.cutoff } });
    }
  }
  const storedAnnual = records.annual && projectArtifact(bindArtifact(records.annual.binding,
    "annual", "SIMULATION", records.annual), binding);
  const annualInput = storedAnnual?.value ? { ...storedAnnual.value, market } : null;
  const annual: AnnualScenarioResult | null = annualInput && calculateAnnualScenarios(annualInput, scope, header);
  const blockers: ReceiptedBlocker[] = searchTrace?.receipt ? [{
    binding, id: searchTrace.id, traceId: searchTrace.id, receiptId: searchTrace.receipt.id,
    summary: { en: "Live patent and register searches were unrun.", th: "ยังไม่ได้ค้นสิทธิบัตรและทะเบียนจริง" },
    nextQuestion: { en: "Which dated search protocol and register should cover this case?", th: "กรณีนี้ควรใช้แผนค้นฉบับใดและตรวจทะเบียนใด" },
    owner: "FTO_EVALUATOR", dueDate: null,
  }] : [];
  const blocker = findCaseBlocker(query.caseId, binding, blockers);
  const memo = records.memos.at(-1);
  const currentMemo = memo ? projectArtifact(bindArtifact(memo.binding, String(memo.version), "SAVED", memo), binding) : null;
  const historicalMemo = query.memoVersion === undefined ? null
    : records.memos.find((record) => record.version === query.memoVersion) ?? null;
  const returns = records.returns.map((value) => projectArtifact(bindArtifact(value.binding,
    `${value.reviewerId}/${value.reviewedOn}`, "SUBMITTED", value), binding));
  const publishedScenarios: Field[] = [...fields.values()].filter((f) =>
    f.id.startsWith("wf005.scenario.") || f.id.startsWith("wf005.forecast."));
  const caseTraces: Trace[] = [...fields.values()].flatMap((f) => traces.get(f.traceId) ?? []);
  return {
    firstSale, cases, history, market, scope, annualInput, blockers,
    view: { provenance: "SIMULATION" as const, header, sourceBinding: source.binding, missingOwners: source.missingOwners,
      search: readSearchRecord(searchRecords, query.caseId), handoff, filing, queue,
      bounds: buildFirstSaleBounds(firstSale, header, filing, handoff), annual, publishedScenarios, blocker,
      memo: currentMemo, memoVersions: records.memos.map(({ binding, version, document }) => ({ binding, version, document })),
      historicalMemo,
      returns, traces: caseTraces },
  };
}

export type WorkflowView = NonNullable<Awaited<ReturnType<typeof projectWorkflow>>>["view"];

export async function runWorkflow(pane: Pane, pin: string, query: WorkflowQuery, records: WorkflowRecords,
  action: WorkflowAction, now: string): Promise<{ ok: true; data: unknown; records: WorkflowRecords } | { ok: false; code: string }> {
  const failure = (code: string) => ({ ok: false as const, code });
  try {
    const current = await projectWorkflow(pane, pin, query, records);
    if (!current) return failure("WORKFLOW_UNAVAILABLE");
    const { header, handoff, filing, queue } = current.view;
    const context = { current: header, handoff, filing, queue, blockers: current.blockers };
    switch (action.action) {
      case "workflowReturn": {
        const result = await validateHandoffReturn(action.payload, handoff, handoff.binding);
        if (!result.accepted) return failure(result.reason);
        if (action.payload.reviewedOn > now.slice(0, 10)) return failure("FUTURE_RETURN");
        return { ok: true, data: result, records: { ...records, returns: [...records.returns, action.payload] } };
      }
      case "workflowReorder": {
        if (!query.period) return failure("MISSING_PERIOD");
        const result = reorderReviewQueue(query.period, current.cases, current.history, { ...action.payload, at: now });
        return { ok: true, data: result, records: { ...records,
          overrides: { ...records.overrides, [query.period.id]: [...result.overrideHistory] } } };
      }
      case "workflowAnnual": {
        const { expectedMemoVersion, binding, scenarios, assumptions } = action.payload;
        const previous = records.memos.at(-1);
        if (expectedMemoVersion !== (previous?.version ?? null)) return failure("HISTORY_CONFLICT");
        if (!action.payload.assumptions.every(({ source }) => source.availableOn === header.cutoff &&
          current.view.publishedScenarios.some((f) => f.id.startsWith("wf005.scenario.") && f.traceId === source.traceId) &&
          current.view.traces.some((t) => t.id === source.traceId && t.source?.edition === source.version &&
            t.source.issuer === source.owner))) return failure("UNADMITTED_ASSUMPTION_SOURCE");
        const input = { binding, scenarios, assumptions, market: current.market };
        const result = calculateAnnualScenarios(input, current.scope, header);
        if (!result.ok) return failure(result.error.code);
        let memos = records.memos;
        if (previous) {
          const revised = await reviseFundingMemo({ binding, issuedOn: now.slice(0, 10), expectedVersion: expectedMemoVersion,
            decision: previous.content.decision, threshold: previous.content.threshold, reopeningTrigger: previous.content.reopeningTrigger,
            firstSale: current.firstSale, annual: { input, scope: current.scope } }, context, previous);
          if (!revised.edition) return failure(revised.status);
          if (revised.status !== "UNCHANGED") memos = [...memos, revised.edition];
        }
        return { ok: true, data: { ...result, provenance: "SIMULATION" }, records: { ...records, annual: { binding, scenarios, assumptions }, memos } };
      }
      case "workflowReferral": {
        if (filing.state !== "current" || bindingState(action.payload.binding, header) !== "current") {
          return failure("STALE_BINDING");
        }
        const ids = new Set(action.payload.taskIds);
        const tasks = filing.checklist.tasks.filter((task) => ids.has(task.id));
        if (!tasks.length || tasks.length !== ids.size || ids.size !== action.payload.taskIds.length) return failure("INVALID_TASKS");
        const lookupIds = new Set(tasks.flatMap((task) => task.lookupIds));
        const issues = handoff.issues.filter((issue) => issue.activity === "filing");
        return { ok: true, data: { provenance: "SIMULATION", binding: handoff.binding, tasks, issues,
          lookups: filing.checklist.lookups.filter((lookup) => lookupIds.has(lookup.id)) }, records };
      }
      case "workflowMemo": {
        if (action.payload.issuedOn > now.slice(0, 10)) return failure("FUTURE_MEMO");
        const result = await reviseFundingMemo({ ...action.payload, firstSale: current.firstSale,
          annual: current.annualInput ? { input: current.annualInput, scope: current.scope } : null },
          context, records.memos.at(-1) ?? null);
        if (!result.edition) return failure(result.status);
        return { ok: true, data: result, records: result.status === "UNCHANGED" ? records
          : { ...records, memos: [...records.memos, result.edition] } };
      }
    }
  } catch (error) {
    return failure(error instanceof TypeError && /^[A-Z_]+$/.test(error.message) ? error.message : "INVALID_WORKFLOW_REQUEST");
  }
}
