import { parseDay } from "../dates.ts";
import type { FilingChecklistView } from "./filing.ts";
import type { HandoffPacket } from "./handoff.ts";
import { bindingState, type Binding, type SpecHeader } from "./spec.ts";

const gates = [
  { kind: "be", basis: "BE_STUDY", owner: "BE", taskId: "be-schedule" },
  { kind: "filing", basis: "FILING_APPROVAL", owner: "RA", taskId: "filing-path" },
  { kind: "supply", basis: "SUPPLY_READINESS", owner: "SUPPLY", taskId: null },
  { kind: "tender", basis: "TENDER_OPPORTUNITY", owner: "PROCUREMENT", taskId: null },
  { kind: "legal", basis: "COUNSEL_PLANNING_NOTE", owner: "COUNSEL", taskId: null },
] as const;

const boundNames = ["earliest", "later"] as const;
const tenderIndex = 3;
type BoundName = typeof boundNames[number];
type Gate = typeof gates[number];
type GateKind = Gate["kind"];

interface DatedSource {
  readonly owner: string;
  readonly version: string;
  readonly availableOn: string;
  readonly traceId: string;
}

interface Milestone {
  readonly binding: Binding;
  readonly basis: Gate["basis"];
  readonly status: "SUPPORTED" | "INVALIDATED";
  readonly date: string;
  readonly label: "observed" | "assumption";
  readonly source: DatedSource;
  readonly relatedId: string | null;
}

export interface FirstSaleInput {
  readonly binding: Binding;
  readonly horizonEnd: string;
  readonly dependencies: Readonly<Partial<Record<BoundName, Readonly<Partial<Record<GateKind, Milestone | null>>>>>>;
}

type DependencyReason = "STALE_BINDING" | "SPEC_SCOPE_UNAVAILABLE" | "INVALID_HORIZON" |
  "FILING_CONTEXT_UNAVAILABLE" | "HANDOFF_CONTEXT_UNAVAILABLE" | "MISSING_INPUT" |
  "INVALID_INPUT" | "OUTSIDE_HORIZON" | "TENDER_BEFORE_READINESS" | "REVERSED_BOUNDS";

interface Dependency {
  readonly kind: GateKind;
  readonly owner: string;
  readonly relatedId: string | null;
  readonly date: string | null;
  readonly label: Milestone["label"] | null;
  readonly source: DatedSource | null;
  readonly reason: DependencyReason | null;
}

export interface FirstSaleBound {
  readonly kind: BoundName;
  readonly state: "CONDITIONAL" | "UNKNOWN";
  readonly label: "scenario";
  readonly date: string | null;
  readonly dependencies: readonly Dependency[];
}

const text = (value: unknown): value is string => typeof value === "string" &&
  !/[\uD800-\uDFFF]/u.test(value) && /[^\p{White_Space}\p{Cc}\u200B\uFEFF]/u.test(value);
const day = (value: unknown): value is string =>
  typeof value === "string" && value.length === 10 && parseDay(value) !== null;

function validSource(source: DatedSource | null | undefined, cutoff: string): source is DatedSource {
  return !!source && text(source.owner) && text(source.version) && text(source.traceId) &&
    day(source.availableOn) && source.availableOn <= cutoff;
}

function projectSource({ owner, version, availableOn, traceId }: DatedSource): DatedSource {
  return { owner, version, availableOn, traceId };
}

const missing = (kind: GateKind, owner: string, relatedId: string | null, reason: DependencyReason): Dependency =>
  ({ kind, owner, relatedId, date: null, label: null, source: null, reason });

/** Project evidence-backed Thai tender opportunities within the selected case's planning horizon. */
export function buildFirstSaleBounds(
  input: FirstSaleInput, current: SpecHeader | null,
  filing: FilingChecklistView | null, handoff: HandoffPacket | null,
): readonly FirstSaleBound[] {
  const cutoff = current?.cutoff;
  const globalReason = bindingState(input.binding, current) !== "current" ? "STALE_BINDING"
    : current?.jurisdiction !== "TH" || !text(current.channel) || !day(cutoff) || current.missingOwners.length
      ? "SPEC_SCOPE_UNAVAILABLE"
    : !day(input.horizonEnd) || input.horizonEnd < cutoff ? "INVALID_HORIZON" : null;
  const checklist = filing?.state === "current" && bindingState(filing.checklist.header, current) === "current"
    ? filing.checklist : null;
  const saleIssueId = "TH/sale";
  const saleIssue = handoff && bindingState(handoff.binding, current) === "current" &&
    day(handoff.asOf) && cutoff && handoff.asOf <= cutoff
    ? handoff.issues.find((issue) => issue.issueId === saleIssueId && issue.jurisdiction === "TH" && issue.activity === "sale")
    : null;

  function dependency(gate: Gate, record: Milestone | null | undefined): Dependency {
    const task = gate.taskId && checklist?.tasks.find((candidate) => candidate.id === gate.taskId);
    const owner = (task && task.owner) || gate.owner;
    const relatedId = gate.kind === "legal" ? saleIssueId : gate.taskId;
    const unknown = (reason: DependencyReason) => missing(gate.kind, owner, relatedId, reason);
    if (globalReason || !cutoff) return unknown(globalReason ?? "SPEC_SCOPE_UNAVAILABLE");
    if (gate.taskId && !task) return unknown("FILING_CONTEXT_UNAVAILABLE");
    if (gate.kind === "legal" && !saleIssue) return unknown("HANDOFF_CONTEXT_UNAVAILABLE");
    if (!record) return unknown("MISSING_INPUT");
    if (bindingState(record.binding, current) !== "current") return unknown("STALE_BINDING");
    if (record.basis !== gate.basis || record.status !== "SUPPORTED" || record.relatedId !== relatedId ||
      (record.label !== "observed" && record.label !== "assumption") ||
      !validSource(record.source, cutoff) || !day(record.date) ||
      (record.label === "observed" && record.date > record.source.availableOn)) return unknown("INVALID_INPUT");
    if (record.date > input.horizonEnd || (gate.kind === "tender" && record.date < cutoff)) {
      return unknown("OUTSIDE_HORIZON");
    }
    return { kind: gate.kind, owner: record.source.owner, relatedId, date: record.date,
      label: record.label, source: projectSource(record.source), reason: null };
  }

  let earlier: string | null = null;
  return boundNames.map((kind) => {
    const dependencies = gates.map((gate) => dependency(gate, input.dependencies[kind]?.[gate.kind]));
    const tender = dependencies[tenderIndex];
    const tenderDate = tender.date;
    if (tenderDate !== null) {
      const reason = dependencies.some((item) => item.date !== null && item.date > tenderDate)
        ? "TENDER_BEFORE_READINESS" : kind === "later" && earlier !== null && tenderDate < earlier ? "REVERSED_BOUNDS" : null;
      if (reason) dependencies[tenderIndex] = missing(tender.kind, tender.owner, tender.relatedId, reason);
    }
    const date = dependencies.some((item) => item.date === null) ? null : tenderDate;
    if (kind === "earliest") earlier = date;
    return { kind, state: date === null ? "UNKNOWN" : "CONDITIONAL", label: "scenario", date, dependencies };
  });
}

export interface ScenarioScope {
  readonly startYear: number;
  readonly quantityUnit: string;
  readonly currency: string;
}

interface NamedScenario { readonly id: string; readonly name: string }

interface AnnualQuantity {
  readonly year: number;
  readonly quantity: number;
  readonly quantityUnit: string;
  readonly label: "observed" | "forecast";
  readonly source: DatedSource;
}

interface AnnualAssumption {
  readonly scenarioId: string;
  readonly year: number;
  readonly quantityUnit: string;
  readonly currency: string;
  readonly share: number;
  readonly shareBasis: "AVAILABLE_PERIOD" | "ANNUAL_EFFECTIVE";
  readonly availableFraction: number;
  readonly marketPrice: number;
  readonly netPrice: number;
  readonly variableUnitCogs: number | null;
  readonly allocatedFixedCogs: number;
  readonly unitCostIncludesFixed: boolean;
  readonly label: "assumption";
  readonly source: DatedSource;
}

export interface AnnualScenarioInput {
  readonly binding: Binding;
  readonly scenarios: readonly NamedScenario[];
  readonly market: readonly AnnualQuantity[];
  readonly assumptions: readonly AnnualAssumption[];
}

export interface AnnualEconomics {
  readonly label: "simulated";
  readonly marketValue: number;
  readonly companyQuantity: number;
  readonly demandShare: number | null;
  readonly revenue: number;
  readonly cogs: number | null;
  readonly grossProfit: number | null;
  readonly grossMargin: number | null;
  readonly cogsReason: "MISSING_VARIABLE_UNIT_COGS" | null;
  readonly grossMarginReason: "ZERO_REVENUE" | "MISSING_VARIABLE_UNIT_COGS" | null;
}

interface AnnualRow {
  readonly market: AnnualQuantity;
  readonly assumption: AnnualAssumption;
  readonly economics: AnnualEconomics;
}

type ScenarioError = "STALE_BINDING" | "MISSING_CUTOFF" | "INVALID_SCOPE" | "INVALID_SCENARIO" |
  "INVALID_QUANTITY" | "DUPLICATE_QUANTITY" | "MISSING_QUANTITY" |
  "INVALID_ASSUMPTION" | "DUPLICATE_ASSUMPTION" | "MISSING_ASSUMPTION" |
  "UNIT_MISMATCH" | "CURRENCY_MISMATCH" | "INVALID_SHARE_BASIS" | "DOUBLE_COUNTED_FIXED_COST" | "NONFINITE_ECONOMICS";

export type AnnualScenarioResult =
  | { readonly ok: true; readonly data: { readonly binding: Binding; readonly scope: ScenarioScope;
    readonly scenarios: readonly NamedScenario[]; readonly rows: readonly AnnualRow[] } }
  | { readonly ok: false; readonly error: { readonly code: ScenarioError; readonly owner: string;
    readonly scenarioId: string | null; readonly year: number | null } };

const nonnegative = (value: number) => Number.isFinite(value) && value >= 0;
const fraction = (value: number) => nonnegative(value) && value <= 1;
const safeId = (id: string) => text(id) && id.length <= 80 && !/[^A-Za-z0-9_-]/.test(id);
const rowKey = (id: string, year: number) => `${id}/${year}`;
const numericFields = ["marketValue", "companyQuantity", "demandShare", "revenue", "cogs", "grossProfit", "grossMargin"] as const;

function economics(quantity: number, row: AnnualAssumption): AnnualEconomics {
  const companyQuantity = quantity * row.share * row.availableFraction;
  const revenue = companyQuantity * row.netPrice;
  const cogs = row.variableUnitCogs === null ? null : companyQuantity * row.variableUnitCogs + row.allocatedFixedCogs;
  const grossProfit = cogs === null ? null : revenue - cogs;
  const cogsReason = cogs === null ? "MISSING_VARIABLE_UNIT_COGS" : null;
  return {
    label: "simulated", marketValue: quantity * row.marketPrice, companyQuantity,
    demandShare: quantity > 0 ? row.share * row.availableFraction : null,
    revenue, cogs, grossProfit, grossMargin: revenue === 0 || grossProfit === null ? null : grossProfit / revenue,
    cogsReason, grossMarginReason: revenue === 0 ? "ZERO_REVENUE" : cogsReason,
  };
}

/** Compare reported economics with recomputed values using the lane's frozen tolerance. */
export function annualEconomicsMatch(expected: AnnualEconomics, reported: AnnualEconomics): boolean {
  return reported.label === expected.label && reported.cogsReason === expected.cogsReason &&
    reported.grossMarginReason === expected.grossMarginReason && numericFields.every((field) => {
      const left = expected[field], right = reported[field];
      return left === null || right === null ? left === right : Number.isFinite(left) && Number.isFinite(right) &&
        Math.abs(left - right) <= Math.max(1e-6, 1e-9 * Math.max(Math.abs(left), Math.abs(right)));
    });
}

/** Compute five annual rows per declared scenario against one prescribed quantity and currency scope. */
export function calculateAnnualScenarios(
  input: AnnualScenarioInput, scope: ScenarioScope, current: SpecHeader | null,
): AnnualScenarioResult {
  const fail = (code: ScenarioError, owner: string, scenarioId: string | null = null, year: number | null = null): AnnualScenarioResult =>
    ({ ok: false, error: { code, owner, scenarioId, year } });
  if (bindingState(input.binding, current) !== "current") return fail("STALE_BINDING", "RD/RA");
  const cutoff = current?.cutoff;
  if (!day(cutoff)) return fail("MISSING_CUTOFF", "RD/RA");
  if (!Number.isInteger(scope.startYear) || scope.startYear < 1 || scope.startYear > 9995 ||
    !text(scope.quantityUnit) || scope.currency.length !== 3 || /[^A-Z]/.test(scope.currency)) {
    return fail("INVALID_SCOPE", "BD");
  }

  const years = Array.from({ length: 5 }, (_, index) => scope.startYear + index);
  const scenarioIds = new Set(input.scenarios.map((scenario) => scenario.id));
  const names = new Set(input.scenarios.map((scenario) => scenario.name));
  if (input.scenarios.length < 3 || scenarioIds.size !== input.scenarios.length || names.size !== input.scenarios.length ||
    input.scenarios.some(({ id, name }) => !safeId(id) || !text(name))) return fail("INVALID_SCENARIO", "BD");

  const market = new Map<number, AnnualQuantity>();
  for (const row of input.market) {
    if (!years.includes(row.year) || !nonnegative(row.quantity) ||
      (row.label !== "observed" && row.label !== "forecast") || !validSource(row.source, cutoff)) {
      return fail("INVALID_QUANTITY", "DATA_OWNER", null, Number.isInteger(row.year) ? row.year : null);
    }
    if (row.quantityUnit !== scope.quantityUnit) return fail("UNIT_MISMATCH", "DATA_OWNER", null, row.year);
    if (market.has(row.year)) return fail("DUPLICATE_QUANTITY", "DATA_OWNER", null, row.year);
    const { year, quantity, quantityUnit, label, source } = row;
    market.set(year, { year, quantity, quantityUnit, label, source: projectSource(source) });
  }
  for (const year of years) if (!market.has(year)) return fail("MISSING_QUANTITY", "DATA_OWNER", null, year);

  const assumptions = new Map<string, AnnualAssumption>();
  for (const row of input.assumptions) {
    const { scenarioId: id, year, quantityUnit, currency, share, shareBasis, availableFraction, marketPrice,
      netPrice, variableUnitCogs, allocatedFixedCogs, unitCostIncludesFixed, label, source } = row;
    if (!scenarioIds.has(id) || !years.includes(year) || !validSource(source, cutoff) || label !== "assumption" ||
      !fraction(share) || !fraction(availableFraction) || ![marketPrice, netPrice, allocatedFixedCogs].every(nonnegative) ||
      (variableUnitCogs !== null && !nonnegative(variableUnitCogs)) || typeof unitCostIncludesFixed !== "boolean") {
      return fail("INVALID_ASSUMPTION", "BD", text(id) ? id : null, Number.isInteger(year) ? year : null);
    }
    if (quantityUnit !== scope.quantityUnit) return fail("UNIT_MISMATCH", "BD", id, year);
    if (currency !== scope.currency) return fail("CURRENCY_MISMATCH", "BD", id, year);
    if (shareBasis !== "AVAILABLE_PERIOD" && !(shareBasis === "ANNUAL_EFFECTIVE" && availableFraction === 1)) {
      return fail("INVALID_SHARE_BASIS", "BD", id, year);
    }
    if (unitCostIncludesFixed && allocatedFixedCogs !== 0) return fail("DOUBLE_COUNTED_FIXED_COST", "BD", id, year);
    const key = rowKey(id, year);
    if (assumptions.has(key)) return fail("DUPLICATE_ASSUMPTION", "BD", id, year);
    assumptions.set(key, { scenarioId: id, year, quantityUnit, currency, share, shareBasis, availableFraction,
      marketPrice, netPrice, variableUnitCogs, allocatedFixedCogs, unitCostIncludesFixed, label, source: projectSource(source) });
  }

  const rows: AnnualRow[] = [];
  for (const { id } of input.scenarios) {
    for (const year of years) {
      const assumption = assumptions.get(rowKey(id, year));
      if (!assumption) return fail("MISSING_ASSUMPTION", "BD", id, year);
      const quantity = market.get(year)!;
      const result = economics(quantity.quantity, assumption);
      if (!numericFields.every((field) => result[field] === null || Number.isFinite(result[field]))) {
        return fail("NONFINITE_ECONOMICS", "BD", id, year);
      }
      rows.push({ market: quantity, assumption, economics: result });
    }
  }
  const { startYear, quantityUnit, currency } = scope;
  const { caseId, specId, version, specSha256, packetSha256 } = input.binding;
  return { ok: true, data: { binding: { caseId, specId, version, specSha256, packetSha256 },
    scope: { startYear, quantityUnit, currency }, scenarios: input.scenarios.map(({ id, name }) => ({ id, name })), rows } };
}
