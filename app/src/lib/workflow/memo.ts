import { parseDay } from "../dates.ts";
import { sha256 } from "../packReader.ts";
import { buildFirstSaleBounds, calculateAnnualScenarios, type AnnualScenarioInput,
  type FirstSaleInput, type ScenarioScope } from "./bounds.ts";
import type { FilingChecklistView } from "./filing.ts";
import type { HandoffPacket } from "./handoff.ts";
import type { ReviewQueue } from "./queue.ts";
import { bindingState, type Binding, type SpecHeader } from "./spec.ts";

type Bilingual = Readonly<{ en: string; th: string }>;

export interface ReceiptedBlocker {
  readonly binding: Binding;
  readonly id: string;
  readonly summary: Bilingual;
  readonly nextQuestion: Bilingual;
  readonly owner: string | null;
  readonly dueDate: string | null;
  readonly traceId: string;
  readonly receiptId: string;
}

interface Decision {
  readonly choice: "GO_TO_FEASIBILITY" | "HOLD" | "NO_GO";
  readonly rationale: Bilingual;
}

export interface MemoInput {
  readonly binding: Binding;
  readonly issuedOn: string;
  readonly expectedVersion: number | null;
  readonly decision: Decision | null;
  readonly threshold: Bilingual;
  readonly reopeningTrigger: Bilingual;
  readonly firstSale: FirstSaleInput;
  readonly annual: Readonly<{ input: AnnualScenarioInput; scope: ScenarioScope }> | null;
}

export interface MemoContext {
  readonly current: SpecHeader | null;
  readonly handoff: HandoffPacket | null;
  readonly filing: FilingChecklistView | null;
  readonly queue: ReviewQueue | null;
  /** Admitted P12 records in the case owner's decision-impact order. */
  readonly blockers: readonly ReceiptedBlocker[];
}

const schema = "mw-funding-memo/1.0.0" as const;
const notice = {
  en: "Internal decision support. The decision and threshold are supplied by the memo author. Dates and economics are conditional planning inputs. Legal, freedom-to-operate, regulatory and investment determinations require qualified review.",
  th: "เอกสารภายในประกอบการตัดสินใจ ผู้จัดทำเป็นผู้ระบุมติและเกณฑ์ วันที่และตัวเลขทางธุรกิจใช้วางแผนตามเงื่อนไข ข้อวินิจฉัยทางกฎหมาย เสรีภาพในการดำเนินการ การขึ้นทะเบียน และการลงทุนต้องผ่านการพิจารณาของผู้มีคุณสมบัติเหมาะสม",
} as const;
const day = (value: string) => typeof value === "string" && value.length === 10 && parseDay(value) !== null;
const text = (value: string) => typeof value === "string" && !/[\uD800-\uDFFF]/u.test(value)
  && /[^\p{White_Space}\p{Cc}\u200B\uFEFF]/u.test(value);
const bilingual = (value: Bilingual) => value != null && text(value.en) && text(value.th);

function pins({ caseId, specId, version, specSha256, packetSha256 }: Binding) {
  return { caseId, specId, version, specSha256, packetSha256 };
}

function admittedBlockers(caseId: string, current: Binding | null, records: readonly ReceiptedBlocker[]) {
  if (current?.caseId !== caseId || bindingState(current, current) !== "current") return [];
  const matched = records.filter((row) => bindingState(row.binding, current) === "current");
  const counts = new Map<string, number>();
  for (const { id } of matched) counts.set(id, (counts.get(id) ?? 0) + 1);
  return matched.filter((row) => text(row.id) && bilingual(row.summary) && bilingual(row.nextQuestion)
    && text(row.traceId) && text(row.receiptId) && (row.owner === null || text(row.owner))
    && (row.dueDate === null || day(row.dueDate)) && counts.get(row.id) === 1)
    .map(({ id, summary, nextQuestion, owner, dueDate, traceId, receiptId }) =>
      ({ binding: pins(current), id, summary: { en: summary.en, th: summary.th },
        nextQuestion: { en: nextQuestion.en, th: nextQuestion.th }, owner, dueDate, traceId, receiptId }));
}

/** Return the first admitted current-case blocker, in the supplied decision-impact order. */
export function findCaseBlocker(caseId: string, current: Binding | null, records: readonly ReceiptedBlocker[]) {
  return admittedBlockers(caseId, current, records)[0] ?? null;
}

const boundKinds = ["earliest", "later"] as const;
const gateKinds = ["be", "filing", "supply", "tender", "legal"] as const;
const source = (s: { owner: string; version: string; availableOn: string; traceId: string }) =>
  [s.owner, s.version, s.availableOn, s.traceId];

function floatBits(value: number) {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value === 0 ? 0 : value);
  return view.getBigUint64(0).toString(16).padStart(16, "0");
}

async function assumptionDigest({ firstSale, annual }: MemoInput) {
  const bounds = boundKinds.map((kind) => gateKinds.map((gate) => {
    const m = firstSale.dependencies[kind]?.[gate];
    return m == null ? null : [Object.values(pins(m.binding)), m.basis, m.status,
      m.date, m.label, source(m.source), m.relatedId];
  }));
  const assumptions = annual?.input.assumptions.map((a) => [
    a.scenarioId, a.year, a.quantityUnit, a.currency, floatBits(a.share), a.shareBasis,
    floatBits(a.availableFraction), floatBits(a.marketPrice), floatBits(a.netPrice),
    a.variableUnitCogs === null ? null : floatBits(a.variableUnitCogs), floatBits(a.allocatedFixedCogs),
    a.unitCostIncludesFixed, a.label, source(a.source),
  ]) ?? null;
  return sha256(new TextEncoder().encode(JSON.stringify([schema, firstSale.horizonEnd, bounds,
    annual ? [annual.scope.startYear, annual.scope.quantityUnit, annual.scope.currency, assumptions] : null])));
}

function evidence(input: MemoInput, context: MemoContext, current: SpecHeader) {
  const { filing, queue } = context;
  const packet = context.handoff;
  const handoff = packet && bindingState(packet.binding, current) === "current"
    && day(packet.asOf) && packet.asOf <= current.cutoff! ? packet : null;
  const checklist = filing?.state === "current" && bindingState(filing.checklist.header, current) === "current"
    ? filing.checklist : null;

  const calculated = input.annual ? calculateAnnualScenarios(input.annual.input, input.annual.scope, current) : null;
  const scenario = calculated?.ok ? {
    state: "SIMULATED" as const, scope: calculated.data.scope, scenarios: calculated.data.scenarios,
    rows: calculated.data.rows.map(({ market, assumption }) => ({
      scenarioId: assumption.scenarioId, year: assumption.year,
      market: { label: market.label, source: market.source },
      assumption: { label: assumption.label, source: assumption.source },
    })),
  } : { state: "UNAVAILABLE" as const, reason: calculated?.error.code ?? "NO_ADMITTED_QUANTITY_SERIES",
    owner: calculated?.error.owner ?? "DATA_OWNER", scenarioId: calculated?.error.scenarioId ?? null,
    year: calculated?.error.year ?? null };

  const scheduled = [...(queue?.active ?? []), ...(queue?.deferred ?? [])];
  const issues = handoff?.issues.map((issue) => {
    const schedule = scheduled.find((row) =>
      row.caseId === current.caseId && row.issueId === issue.issueId && bindingState(row.binding, current) === "current");
    return { issueId: issue.issueId, label: issue.label, registerGap: issue.registerGap,
      owner: schedule?.assignee ?? null, dueDate: schedule?.deadline ?? null };
  }) ?? null;
  const searchScope = handoff?.issues.map(({ issueId, searchRows, searchGap }) =>
    ({ issueId, searchGap, rows: searchRows })) ?? null;
  return {
    spec: current,
    bounds: buildFirstSaleBounds(input.firstSale, current, filing, handoff),
    scenario,
    handoff: { asOf: handoff?.asOf ?? null, reviewState: "HUMAN_PENDING" as const, issues },
    filing: checklist ? { state: "OPEN" as const, tasks: checklist.tasks, lookups: checklist.lookups } : {
      state: filing?.state === "current" ? "STALE" as const : filing?.state ?? "UNAVAILABLE" as const, tasks: null, lookups: null },
    searchScope,
  };
}

type ChangeReason = "INITIAL" | "CASE_BINDING_CHANGED" | "BOUND_ASSUMPTIONS_CHANGED" | "MEMO_UPDATED";
export interface FundingMemoEdition {
  readonly schema: typeof schema;
  readonly version: number;
  readonly supersedes: number | null;
  readonly changeReason: ChangeReason;
  readonly assumptionSha256: string;
  readonly binding: Binding;
  readonly document: Readonly<{ kind: "investment"; issue: string; cutoff: string; key: string }>;
  readonly content: Readonly<{
    decision: Decision | null;
    threshold: Bilingual;
    reopeningTrigger: Bilingual;
    notice: Bilingual;
    evidence: ReturnType<typeof evidence>;
    blockers: readonly ReceiptedBlocker[];
  }>;
}

export type MemoResult =
  | { status: "CREATED" | "REOPENED" | "UNCHANGED"; edition: FundingMemoEdition }
  | { status: "INVALID_MEMO" | "STALE_BINDING" | "HISTORY_CONFLICT"; edition: null };

function comparable(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(comparable).join(",") + "]";
  if (value != null && typeof value === "object") {
    const fields = Object.entries(value).sort(([a], [b]) => a < b ? -1 : Number(a > b));
    return "{" + fields.map(([key, child]) => JSON.stringify(key) + ":" + comparable(child)).join(",") + "}";
  }
  return JSON.stringify(value);
}

/** Build one edition. The adapter appends it to a case-local history in a serialized write. */
export async function reviseFundingMemo(
  input: MemoInput, context: MemoContext, previous: FundingMemoEdition | null,
): Promise<MemoResult> {
  const { current } = context;
  if (!current || bindingState(input.binding, current) !== "current"
    || bindingState(input.firstSale.binding, current) !== "current"
    || (input.annual && bindingState(input.annual.input.binding, current) !== "current")) {
    return { status: "STALE_BINDING", edition: null };
  }
  if (!current.cutoff || !day(current.cutoff) || !day(input.issuedOn) || input.issuedOn < current.cutoff
    || !bilingual(input.threshold) || !bilingual(input.reopeningTrigger) || (input.decision !== null
      && (!["GO_TO_FEASIBILITY", "HOLD", "NO_GO"].includes(input.decision.choice)
        || !bilingual(input.decision.rationale)))) {
    return { status: "INVALID_MEMO", edition: null };
  }
  if (input.expectedVersion !== (previous?.version ?? null) || (previous && (previous.schema !== schema || previous.binding.caseId !== current.caseId
    || !Number.isInteger(previous.version) || previous.version < 1 || previous.version >= 0xffff_ffff
    || input.issuedOn < previous.document.issue))) {
    return { status: "HISTORY_CONFLICT", edition: null };
  }

  const assumptionSha256 = await assumptionDigest(input);
  const binding = pins(current);
  const changeReason: ChangeReason = !previous ? "INITIAL"
    : bindingState(previous.binding, current) !== "current" ? "CASE_BINDING_CHANGED"
    : previous.assumptionSha256 !== assumptionSha256 ? "BOUND_ASSUMPTIONS_CHANGED" : "MEMO_UPDATED";
  const reopened = changeReason === "CASE_BINDING_CHANGED" || changeReason === "BOUND_ASSUMPTIONS_CHANGED";
  const content = structuredClone({
    decision: reopened ? null : input.decision, threshold: input.threshold, reopeningTrigger: input.reopeningTrigger,
    notice, evidence: evidence(input, context, current), blockers: admittedBlockers(binding.caseId, current, context.blockers),
  });
  if (!reopened && previous && comparable(previous.content) === comparable(content)) {
    return { status: "UNCHANGED", edition: previous };
  }
  const version = (previous?.version ?? 0) + 1;
  return { status: reopened ? "REOPENED" : "CREATED", edition: {
    schema, version, supersedes: previous?.version ?? null, changeReason, assumptionSha256, binding,
    document: { kind: "investment", issue: input.issuedOn, cutoff: current.cutoff,
      key: binding.caseId + "/funding-memo/" + version }, content,
  } };
}
