import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildFilingChecklist } from "../../../src/lib/workflow/filing.ts";
import { buildHandoffPacket, type HandoffInput } from "../../../src/lib/workflow/handoff.ts";
import { findCaseBlocker, reviseFundingMemo, type MemoInput } from "../../../src/lib/workflow/memo.ts";
import { buildReviewQueue } from "../../../src/lib/workflow/queue.ts";
import { bindSpec, sealSpec } from "../../../src/lib/workflow/spec.ts";
import boundsFixture from "../bounds/cases.fixture.json";
import fixture from "./cases.fixture.json";

const gates = ["be", "filing", "supply", "tender", "legal"] as const;
const boundKinds = ["earliest", "later"] as const;

async function setup(evidenceSha256 = boundsFixture.handoff.evidenceSha256) {
  const spec = await sealSpec(boundsFixture.spec);
  const handoff = await buildHandoffPacket({ ...boundsFixture.handoff, evidenceSha256, spec,
    scopes: boundsFixture.handoff.scopes as HandoffInput["scopes"] }, spec,
  [{ caseId: spec.caseId, rows: fixture.searchRows }]);
  if (!handoff) throw new Error("Missing FIXTURE handoff");
  const { binding } = handoff;
  const current = bindSpec(spec, binding);
  if (!current) throw new Error("Missing FIXTURE header");
  const milestones = structuredClone(boundsFixture.firstSale.dependencies);
  const dependencies = Object.fromEntries(boundKinds.map((kind) =>
    [kind, Object.fromEntries(gates.map((gate) => [gate, { ...milestones[kind][gate], binding }]))]));
  const input: MemoInput = {
    binding, issuedOn: fixture.issuedOn, expectedVersion: null,
    decision: { ...fixture.decision, choice: "HOLD" },
    threshold: fixture.threshold, reopeningTrigger: fixture.reopeningTrigger,
    firstSale: { binding, horizonEnd: boundsFixture.firstSale.horizonEnd, dependencies },
    annual: { input: { ...structuredClone(boundsFixture.annual), binding } as NonNullable<MemoInput["annual"]>["input"],
      scope: boundsFixture.scope },
  };
  const filing = buildFilingChecklist(binding, current, fixture.filingDates);
  const queue = buildReviewQueue(fixture.period, [{ packet: handoff, currentBinding: current, schedules: [fixture.schedule] }], []);
  const blockers = fixture.blockers.map((row) => ({ ...row, binding }));
  return { input, context: { current, handoff, filing, queue, blockers } };
}

function serialize(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(serialize).join(",") + "]";
  if (value != null && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return "{" + Object.keys(obj).sort().map((key) => JSON.stringify(key) + ":" + serialize(obj[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

describe("P09 internal funding memo", () => {
  it("matches the complete shared edition and P12 oracle", async () => {
    const { input, context } = await setup();
    const first = await reviseFundingMemo(input, context, null);
    const earliest = { ...input.firstSale.dependencies.earliest, be: null };
    const updated = { ...input, expectedVersion: 1, issuedOn: "2028-01-04", firstSale: {
      ...input.firstSale, dependencies: { ...input.firstSale.dependencies, earliest },
    } };
    const second = await reviseFundingMemo(updated, context, first.edition);
    const third = await reviseFundingMemo({ ...updated, expectedVersion: 2, issuedOn: "2028-01-05" },
      context, second.edition);
    const primary = findCaseBlocker(input.binding.caseId, context.current, context.blockers);
    expect(first.edition?.content.evidence.bounds.map(({ date }) => date)).toEqual(boundsFixture.expectedBounds);
    expect(first.edition?.content.evidence.handoff).toMatchObject({ reviewState: "HUMAN_PENDING",
      issues: [{ issueId: "TH/sale", owner: "FIXTURE-COUNSEL", dueDate: "2028-01-15" }] });
    expect(first.edition?.content.evidence.filing.tasks).toContainEqual(expect.objectContaining({
      id: "be-schedule", owner: "BE", dueDate: "2028-01-14",
    }));
    expect(first.edition?.content.evidence.searchScope?.[0].rows?.map(({ hitCount }) => hitCount)).toEqual([0, null]);
    expect(first.edition?.content.evidence.scenario).toMatchObject({ state: "SIMULATED", rows: expect.any(Array) });
    expect(first.edition?.content.decision).toEqual(fixture.decision);
    expect(second).toMatchObject({ status: "REOPENED", edition: { version: 2, supersedes: 1,
      document: { kind: "investment", issue: "2028-01-04", key: input.binding.caseId + "/funding-memo/2" },
      changeReason: "BOUND_ASSUMPTIONS_CHANGED", content: { decision: null } } });
    expect(third).toMatchObject({ status: "CREATED", edition: { version: 3, supersedes: 2,
      content: { decision: fixture.decision } } });
    expect(createHash("sha256").update(serialize([first, second, third, primary])).digest("hex")).toBe(fixture.expectedSha256);
  });

  it.each(boundKinds.flatMap((kind) => gates.map((gate) => [kind, gate] as const)))(
    "reopens after the %s %s assumption changes even if the bound date stays fixed", async (kind, gate) => {
      const { input, context } = await setup();
      const first = (await reviseFundingMemo(input, context, null)).edition!;
      const milestone = input.firstSale.dependencies[kind]![gate]!;
      const edited = { ...milestone, source: { ...milestone.source, version: "FIXTURE-revised-v2" } };
      const result = await reviseFundingMemo({ ...input, expectedVersion: 1, firstSale: { ...input.firstSale, dependencies: {
        ...input.firstSale.dependencies, [kind]: { ...input.firstSale.dependencies[kind], [gate]: edited },
      } } }, context, first);
      expect(result.status).toBe("REOPENED");
      expect(result.edition?.content.decision).toBeNull();
      expect(result.edition?.content.evidence.bounds.map(({ date }) => date)).toEqual(boundsFixture.expectedBounds);
      expect(first.content.decision).toEqual(fixture.decision);
    });

  it("reopens on an edit hidden behind an unavailable projection and rejects replay", async () => {
    const { input, context } = await setup();
    const annual = input.annual!;
    const absentMarket = { ...annual.input, market: [] };
    const unavailable = { ...input, annual: { ...annual, input: absentMarket } };
    const first = (await reviseFundingMemo(unavailable, context, null)).edition!;
    const assumptions = absentMarket.assumptions.map((a, i) => i === 0 ? { ...a, netPrice: 27 } : a);
    const edited = { ...unavailable, expectedVersion: 1, annual: { ...annual, input: { ...absentMarket, assumptions } } };
    const result = await reviseFundingMemo(edited, context, first);
    expect(result.status).toBe("REOPENED");
    expect(result.edition?.content.evidence.scenario).toEqual(first.content.evidence.scenario);
    expect(await reviseFundingMemo(edited, context, result.edition)).toEqual({ status: "HISTORY_CONFLICT", edition: null });
  });

  it("treats unchanged content as idempotent and validates the issue date and history", async () => {
    const { input, context } = await setup();
    const first = (await reviseFundingMemo(input, context, null)).edition!;
    expect(await reviseFundingMemo({ ...input, expectedVersion: 1 }, context, first))
      .toEqual({ status: "UNCHANGED", edition: first });
    expect((await reviseFundingMemo({ ...input, expectedVersion: 1, issuedOn: "2028-01-01" }, context, first)).status)
      .toBe("HISTORY_CONFLICT");
    expect((await reviseFundingMemo({ ...input, issuedOn: "2028-02-30" }, context, null)).status).toBe("INVALID_MEMO");
    expect((await reviseFundingMemo({ ...input, expectedVersion: 2 }, context, null)).status).toBe("HISTORY_CONFLICT");
  });

  it("reopens after packet replacement and withholds old case evidence", async () => {
    const old = await setup();
    const first = (await reviseFundingMemo(old.input, old.context, null)).edition!;
    const current = await setup("f".repeat(64));
    expect((await reviseFundingMemo(old.input, current.context, first)).status).toBe("STALE_BINDING");
    const latest = await reviseFundingMemo({ ...current.input, expectedVersion: 1, annual: null },
      { ...old.context, current: current.context.current }, first);
    expect(latest).toMatchObject({ status: "REOPENED", edition: { changeReason: "CASE_BINDING_CHANGED",
      content: { decision: null, blockers: [], evidence: { handoff: { reviewState: "HUMAN_PENDING", issues: null },
        searchScope: null, filing: { state: "STALE", tasks: null },
        scenario: { state: "UNAVAILABLE", reason: "NO_ADMITTED_QUANTITY_SERIES" } } } } });
  });
});

describe("P12 receipted blocker finder", () => {
  it("uses the first admissible row for this case and preserves unknown owner and due date", async () => {
    const { context, input } = await setup();
    const [primary, fallback] = context.blockers;
    const wrongPacket = { ...primary, binding: { ...primary.binding, packetSha256: "f".repeat(64) } };
    expect(findCaseBlocker(input.binding.caseId, context.current, [wrongPacket, primary, fallback])).toEqual(primary);
    expect(findCaseBlocker(input.binding.caseId, context.current, [primary, primary, fallback])).toEqual(fallback);
    expect(findCaseBlocker(input.binding.caseId, context.current, [{ ...primary, receiptId: " " }, fallback])).toEqual(fallback);
    expect(findCaseBlocker("another-case", context.current, context.blockers)).toBeNull();
    expect(findCaseBlocker(input.binding.caseId, null, context.blockers)).toBeNull();
  });
});
