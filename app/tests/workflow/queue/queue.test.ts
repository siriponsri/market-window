import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildHandoffPacket, type HandoffInput } from "../../../src/lib/workflow/handoff.ts";
import {
  buildReviewQueue, reorderReviewQueue, type IssueSchedule, type QueueIssueRef,
  type ReorderRequest, type ReviewCase, type ReviewQueue,
} from "../../../src/lib/workflow/queue.ts";
import { sealSpec } from "../../../src/lib/workflow/spec.ts";
import fixture from "./cases.fixture.json";

async function packet(id: string, schedules: readonly IssueSchedule[], evidenceSha256: string, strength = "5 mg") {
  const spec = await sealSpec({
    caseId: id, specId: "FIXTURE-SPEC", version: "1",
    presentation: { ingredient: "FIXTURE-INGREDIENT", strength, dosageForm: "tablet", route: "oral" },
    jurisdiction: null, channel: null, cutoff: fixture.asOf,
  });
  const scopes = schedules.map(({ issueId }): HandoffInput["scopes"][number] => {
    const [jurisdiction, activity] = issueId.split("/");
    return { jurisdiction, activity, specFields: ["presentation.strength"], candidates: [] };
  });
  const result = await buildHandoffPacket({ spec, asOf: fixture.asOf, evidenceSha256, scopes }, spec, []);
  if (!result) throw new Error("Expected a sealed FIXTURE packet.");
  return result;
}

async function setup() {
  const cases = await Promise.all(fixture.cases.map(async ({ id, schedules, packetChanged }): Promise<ReviewCase> => {
    const typedSchedules = schedules as IssueSchedule[];
    const candidate = await packet(id, typedSchedules, fixture.evidenceSha256);
    const current = packetChanged ? await packet(id, typedSchedules, fixture.replacementEvidenceSha256) : candidate;
    return { packet: candidate, currentBinding: current.binding, schedules: typedSchedules };
  }));
  function reference(id: string): QueueIssueRef {
    const match = cases.find(({ packet }) => packet.issues.some(({ issueId }) => `${packet.binding.caseId}/${issueId}` === id));
    if (!match) throw new Error(`Unknown FIXTURE issue ${id}`);
    return { id, binding: match.packet.binding };
  }
  const requests = fixture.moves.map(({ issueId, anchorId, placement, actor, at, reason, expectedHistoryLength }): ReorderRequest =>
    ({ issue: reference(issueId), anchor: reference(anchorId), placement: placement as ReorderRequest["placement"],
      actor, at, reason, expectedHistoryLength }));
  return { cases, requests, reference };
}

const period = fixture.period;
const rows = (queue: ReviewQueue) => [...queue.active, ...queue.deferred];
const order = (queue: ReviewQueue) => rows(queue).map(({ id, orderingReason }) => [id, orderingReason]);

function digest(queue: ReviewQueue): string {
  const json = JSON.stringify(queue, (_, value: unknown) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return value;
    const record = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(record).sort().map((key) => [key, record[key]]));
  });
  return createHash("sha256").update(json, "utf8").digest("hex");
}

describe("P10 review scheduling (FIXTURE)", () => {
  it("orders by deadline, descending declared priority and stable ID, independent of input order", async () => {
    const { cases } = await setup();
    const queue = buildReviewQueue(period, cases);
    expect(order(queue)).toEqual(fixture.defaultOrder);
    expect(buildReviewQueue(period, [...cases].reverse().map((row) => ({ ...row, schedules: [...row.schedules].reverse() })))).toEqual(queue);
    expect(rows(queue).map(({ defaultPosition, position }) => [defaultPosition, position])).toEqual([[1, 1], [2, 2], [3, 3], [4, 4], [5, 5]]);
    expect(queue.active[1]).toMatchObject({ jurisdiction: "TH", activity: "manufacture", deadline: "2026-12-08",
      assignee: "FIXTURE-TH-EVALUATOR", registerGap: "NO_DATED_REGISTER_EVIDENCE" });
    expect(queue.notice).toBe("Queue positions show review scheduling only. Qualified counsel determines freedom to operate.");
    expect(digest(queue)).toBe(fixture.expectedBaseSha256);
  });

  it("applies the period capacity after ordering and preserves unknown scheduling fields", async () => {
    const { cases } = await setup();
    const queue = buildReviewQueue(period, cases);
    expect(queue.active).toHaveLength(2);
    expect(queue.deferred.map(({ deferredReason }) => deferredReason)).toEqual(Array(3).fill("PERIOD_CAPACITY_REACHED"));
    expect(queue.deferred[2]).toMatchObject({ deadline: null, assignee: null });
    expect(buildReviewQueue({ ...period, capacity: 0 }, cases).deferred).toHaveLength(5);
    expect(buildReviewQueue({ ...period, capacity: 10 }, cases).deferred).toEqual([]);
    const unscheduled = buildReviewQueue(period, [{ ...cases[0], schedules: [] }]);
    expect(unscheduled.active[0]).toMatchObject({ deadline: null, assignee: null, priority: 0, orderingReason: "ONLY_ELIGIBLE_ISSUE" });
  });

  it("returns stale metadata only and never spends a slot on stale issues", async () => {
    const { cases } = await setup();
    const queue = buildReviewQueue(period, cases);
    expect(queue.stale.map(({ id, reason }) => [id, reason])).toEqual([
      ["FIXTURE-NEAR/TH/import", "ISSUE_MARKED_STALE"], ["FIXTURE-OLD/TH/sale", "STALE_BINDING"],
    ]);
    expect(queue.stale.every((row) => row.state === "STALE" && !Object.hasOwn(row, "deadline") && !Object.hasOwn(row, "registerGap"))).toBe(true);
    expect(rows(queue).some(({ id }) => queue.stale.some((row) => row.id === id))).toBe(false);
    const missing = buildReviewQueue(period, [{ ...cases[0], currentBinding: null }]);
    expect(missing.active).toEqual([]);
    expect(missing.stale[0].reason).toBe("STALE_BINDING");
  });

  it("appends each move with its original positions and reproduces the complete reviewed output", async () => {
    const { cases, requests } = await setup();
    const first = reorderReviewQueue(period, cases, [], requests[0]);
    const final = reorderReviewQueue(period, cases, first.overrideHistory, requests[1]);
    expect(order(final)).toEqual(fixture.finalOrder);
    expect(final.active.map(({ id }) => id)).toEqual([requests[0].issue.id, requests[1].issue.id]);
    expect(final.overrideHistory[0]).toEqual(first.overrideHistory[0]);
    expect(first.overrideHistory).toHaveLength(1);
    final.overrideHistory.forEach((event, index) => {
      const { expectedHistoryLength: _length, ...move } = requests[index];
      const { beforePosition, afterPosition } = fixture.moves[index];
      expect(event).toEqual({ ...move, periodId: period.id, beforePosition, afterPosition });
    });
    expect(buildReviewQueue(period, cases, final.overrideHistory)).toEqual(final);
    expect(digest(final)).toBe(fixture.expectedFinalSha256);
  });

  it("skips superseded move subjects and anchors and retains their original history", async () => {
    const { cases, requests } = await setup();
    const first = reorderReviewQueue(period, cases, [], requests[0]);
    const final = reorderReviewQueue(period, cases, first.overrideHistory, requests[1]);
    const replaced = await packet(cases[0].packet.binding.caseId, cases[0].schedules, fixture.evidenceSha256, "10 mg");
    const changed = [{ ...cases[0], packet: replaced, currentBinding: replaced.binding }, ...cases.slice(1)];
    expect(order(buildReviewQueue(period, changed, final.overrideHistory))).toEqual(fixture.defaultOrder);
    expect(buildReviewQueue(period, changed, final.overrideHistory).overrideHistory).toEqual(final.overrideHistory);
    expect(() => reorderReviewQueue(period, changed, [], requests[0])).toThrow("ISSUE_NOT_CURRENT");
    expect(order(buildReviewQueue({ ...period, id: "FIXTURE-NEXT" }, cases, final.overrideHistory))).toEqual(fixture.defaultOrder);
  });

  it("moves a first row after the last row and fills the vacated active slot", async () => {
    const { cases, requests, reference } = await setup();
    const moved = reorderReviewQueue(period, cases, [], { ...requests[0], placement: "after", issue: requests[0].anchor,
      anchor: reference("FIXTURE-NEAR/US/sale") });
    expect(moved.active.map(({ id }) => id)).toEqual(["FIXTURE-NEAR/TH/manufacture", "FIXTURE-NEAR/TH/sale"]);
    expect(moved.deferred.at(-1)).toMatchObject({ id: "FIXTURE-NEAR/US/manufacture", position: 5, defaultPosition: 1 });
    expect(moved.overrideHistory[0]).toMatchObject({ beforePosition: 1, afterPosition: 5 });
  });

  it("rejects invalid audit fields, stale or missing rows, no-ops and concurrent history changes", async () => {
    const { cases, requests, reference } = await setup();
    const request = requests[0];
    const reorder = (change: Partial<ReorderRequest>) => reorderReviewQueue(period, cases, [], { ...request, ...change });
    expect(() => reorder({ reason: "\u200b " })).toThrow("INVALID_OVERRIDE");
    expect(() => reorder({ at: "2026-12-03T24:10:00.000Z" })).toThrow("INVALID_OVERRIDE");
    expect(() => reorder({ expectedHistoryLength: 1 })).toThrow("HISTORY_CHANGED");
    expect(() => reorder({ issue: reference("FIXTURE-NEAR/TH/import") })).toThrow("ISSUE_NOT_CURRENT");
    expect(() => reorder({ anchor: { ...request.anchor, id: "FIXTURE-MISSING" } })).toThrow("ISSUE_NOT_CURRENT");
    expect(() => reorder({ anchor: reference("FIXTURE-NEAR/US/sale") })).toThrow("NO_POSITION_CHANGE");
  });

  it("rejects invalid calendar days, periods, capacities and duplicate scheduling inputs", async () => {
    const { cases } = await setup();
    expect(() => buildReviewQueue({ ...period, capacity: -1 }, cases)).toThrow("INVALID_PERIOD");
    expect(() => buildReviewQueue({ ...period, startsOn: "2026-12-10" }, cases)).toThrow("INVALID_PERIOD");
    expect(() => buildReviewQueue(period, [cases[0], cases[0]])).toThrow("DUPLICATE_CASE");
    expect(() => buildReviewQueue(period, [{ ...cases[0], schedules: [{ ...cases[0].schedules[0], deadline: "2026-02-29" }] }])).toThrow("INVALID_SCHEDULE");
    expect(() => buildReviewQueue(period, [{ ...cases[0], schedules: [...cases[0].schedules, ...cases[0].schedules] }])).toThrow("INVALID_SCHEDULE");
  });
});
