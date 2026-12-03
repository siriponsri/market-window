import { parseDay } from "../dates.ts";
import type { HandoffPacket } from "./handoff.ts";
import { bindingState, type Binding, type BindingState } from "./spec.ts";

export interface ReviewPeriod {
  readonly id: string;
  readonly startsOn: string;
  readonly endsOn: string;
  readonly capacity: number;
}

export interface IssueSchedule {
  readonly issueId: string;
  readonly deadline: string | null;
  readonly priority: number;
  readonly assignee: string | null;
  readonly state?: BindingState | null;
}

export interface ReviewCase {
  readonly packet: HandoffPacket;
  /** Load the selected binding independently of the candidate packet. */
  readonly currentBinding: Binding | null;
  readonly schedules: readonly IssueSchedule[];
}

export interface QueueIssueRef {
  readonly id: string;
  readonly binding: Binding;
}

type OrderingReason = "DEADLINE" | "DECLARED_PRIORITY" | "STABLE_ID" | "ONLY_ELIGIBLE_ISSUE" | "MANUAL_OVERRIDE";

interface IssueIdentity extends QueueIssueRef {
  readonly caseId: string;
  readonly issueId: string;
}

interface EligibleIssue extends IssueIdentity {
  readonly jurisdiction: string;
  readonly activity: string;
  readonly registerGap: string | null;
  readonly deadline: string | null;
  readonly priority: number;
  readonly assignee: string | null;
}

export interface QueueRow extends EligibleIssue {
  readonly defaultPosition: number;
  readonly position: number;
  readonly orderingReason: OrderingReason;
}

interface DeferredRow extends QueueRow {
  readonly deferredReason: "PERIOD_CAPACITY_REACHED";
}

interface StaleRow extends IssueIdentity {
  readonly state: "STALE";
  readonly reason: "STALE_BINDING" | "ISSUE_MARKED_STALE";
}

interface Move {
  readonly issue: QueueIssueRef;
  readonly anchor: QueueIssueRef;
  readonly placement: "before" | "after";
  readonly actor: string;
  readonly at: string;
  readonly reason: string;
}

export interface ReorderRequest extends Move {
  readonly expectedHistoryLength: number;
}

export interface ReviewOverride extends Move {
  readonly periodId: string;
  readonly beforePosition: number;
  readonly afterPosition: number;
}

export interface ReviewQueue {
  readonly period: ReviewPeriod;
  readonly active: readonly QueueRow[];
  readonly deferred: readonly DeferredRow[];
  readonly stale: readonly StaleRow[];
  readonly overrideHistory: readonly ReviewOverride[];
  readonly notice: string;
}

const NOTICE = "Queue positions show review scheduling only. Qualified counsel determines freedom to operate.";
const MAX_U32 = 0xffff_ffff;
const day = (value: string) => typeof value === "string" && value.length === 10 && parseDay(value) !== null;
const text = (value: string) => typeof value === "string" && !/[\uD800-\uDFFF]/u.test(value)
  && /[^\p{White_Space}\p{Cc}\u200B\uFEFF]/u.test(value);
const count = (value: number) => Number.isInteger(value) && value >= 0 && value <= MAX_U32;
const compare = (left: string, right: string) => left < right ? -1 : Number(left > right);

function validTime(value: string): boolean {
  return typeof value === "string" && value.length === 24 && day(value.slice(0, 10))
    && /^T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d\.\d{3}Z$/.test(value.slice(10));
}

function defaultReason(row: EligibleIssue, neighbour: EligibleIssue | undefined): OrderingReason {
  if (!neighbour) return "ONLY_ELIGIBLE_ISSUE";
  if (row.deadline !== neighbour.deadline) return "DEADLINE";
  return row.priority !== neighbour.priority ? "DECLARED_PRIORITY" : "STABLE_ID";
}

function issueRef({ id, binding }: QueueIssueRef): QueueIssueRef {
  const { caseId, specId, version, specSha256, packetSha256 } = binding;
  return { id, binding: { caseId, specId, version, specSha256, packetSha256 } };
}

function collectCases(cases: readonly ReviewCase[]) {
  const eligible: EligibleIssue[] = [];
  const stale: StaleRow[] = [];
  const seenCases = new Set<string>();
  for (const { packet, currentBinding, schedules } of cases) {
    const { caseId } = packet.binding;
    if (seenCases.has(caseId)) throw new TypeError("DUPLICATE_CASE");
    seenCases.add(caseId);
    const issueIds = new Set(packet.issues.map(({ issueId }) => issueId));
    const byIssue = new Map<string, IssueSchedule>();
    for (const schedule of schedules) {
      if (!issueIds.has(schedule.issueId) || byIssue.has(schedule.issueId)
        || (schedule.deadline !== null && !day(schedule.deadline)) || !count(schedule.priority)
        || (schedule.assignee !== null && !text(schedule.assignee))
        || (schedule.state != null && schedule.state !== "current" && schedule.state !== "STALE")) {
        throw new TypeError("INVALID_SCHEDULE");
      }
      byIssue.set(schedule.issueId, schedule);
    }
    const freshness = bindingState(packet.binding, currentBinding);
    for (const { issueId, jurisdiction, activity, registerGap } of packet.issues) {
      const identity = { ...issueRef({ id: `${caseId}/${issueId}`, binding: packet.binding }), caseId, issueId };
      const schedule = byIssue.get(issueId);
      if (freshness === "STALE" || schedule?.state === "STALE") {
        stale.push({ ...identity, state: "STALE", reason: freshness === "STALE" ? "STALE_BINDING" : "ISSUE_MARKED_STALE" });
        continue;
      }
      eligible.push({ ...identity, jurisdiction, activity, registerGap, deadline: schedule?.deadline ?? null,
        priority: schedule?.priority ?? 0, assignee: schedule?.assignee ?? null });
    }
  }
  // Valid ISO days start with a digit. An unknown deadline sorts after every known day.
  eligible.sort((a, b) => compare(a.deadline ?? "~", b.deadline ?? "~")
    || b.priority - a.priority || compare(a.id, b.id));
  stale.sort((a, b) => compare(a.id, b.id));
  return { eligible, stale };
}

function movePositions(rows: readonly QueueRow[], move: Move): [number, number] | null {
  if (move.issue.id === move.anchor.id) return null;
  const find = (target: QueueIssueRef) => rows.findIndex((row) => row.id === target.id
    && bindingState(target.binding, row.binding) === "current");
  const from = find(move.issue);
  const anchor = find(move.anchor);
  if (from < 0 || anchor < 0) return null;
  return [from, anchor - Number(from < anchor) + Number(move.placement === "after")];
}

function applyMove(rows: QueueRow[], from: number, to: number): void {
  if (from === to) return;
  const [row] = rows.splice(from, 1);
  rows.splice(to, 0, row);
  for (let index = Math.min(from, to); index <= Math.max(from, to); index++) {
    rows[index] = { ...rows[index], position: index + 1, orderingReason: "MANUAL_OVERRIDE" };
  }
}

function split(rows: readonly QueueRow[], capacity: number) {
  return {
    active: rows.slice(0, capacity),
    deferred: rows.slice(capacity).map((row): DeferredRow => ({ ...row, deferredReason: "PERIOD_CAPACITY_REACHED" })),
  };
}

function projectRows(period: ReviewPeriod, cases: readonly ReviewCase[], history: readonly ReviewOverride[]) {
  const { id, startsOn, endsOn, capacity } = period;
  if (!text(id) || !day(startsOn) || !day(endsOn) || startsOn > endsOn || !count(capacity)) {
    throw new TypeError("INVALID_PERIOD");
  }
  const { eligible, stale } = collectCases(cases);
  const rows = eligible.map((row, index): QueueRow => ({ ...row, defaultPosition: index + 1, position: index + 1,
    orderingReason: defaultReason(row, eligible[index === 0 ? 1 : index - 1]) }));
  for (const event of history) {
    if (event.periodId !== id) continue;
    const positions = movePositions(rows, event);
    if (positions) applyMove(rows, ...positions);
  }
  return { rows, stale };
}

function view(period: ReviewPeriod, rows: QueueRow[], stale: StaleRow[], history: ReviewOverride[]): ReviewQueue {
  const { id, startsOn, endsOn, capacity } = period;
  return { period: { id, startsOn, endsOn, capacity }, ...split(rows, capacity), stale,
    overrideHistory: history, notice: NOTICE };
}

/** Project a period from one admitted P06 packet per case and the persisted append-only history. */
export function buildReviewQueue(
  period: ReviewPeriod, cases: readonly ReviewCase[], history: readonly ReviewOverride[] = [],
): ReviewQueue {
  const { rows, stale } = projectRows(period, cases, history);
  return view(period, rows, stale, structuredClone([...history]));
}

/** Reload period, cases and history within the same transaction as the append. */
export function reorderReviewQueue(
  period: ReviewPeriod, cases: readonly ReviewCase[], history: readonly ReviewOverride[], request: ReorderRequest,
): ReviewQueue {
  const { rows, stale } = projectRows(period, cases, history);
  const { actor, at, reason, placement } = request;
  if (!text(actor) || !validTime(at) || !text(reason) || (placement !== "before" && placement !== "after")) {
    throw new TypeError("INVALID_OVERRIDE");
  }
  if (request.expectedHistoryLength !== history.length) throw new TypeError("HISTORY_CHANGED");
  const positions = movePositions(rows, request);
  if (!positions) throw new TypeError("ISSUE_NOT_CURRENT");
  const [from, to] = positions;
  if (from === to) throw new TypeError("NO_POSITION_CHANGE");
  const event: ReviewOverride = { issue: issueRef(request.issue), anchor: issueRef(request.anchor), placement,
    actor, at, reason, periodId: period.id, beforePosition: from + 1, afterPosition: to + 1 };
  applyMove(rows, from, to);
  return view(period, rows, stale, [...structuredClone(history), event]);
}
