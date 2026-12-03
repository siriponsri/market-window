import { describe, expect, it } from "vitest";
import { buildHandoffPacket, validateHandoffReturn, type HandoffInput } from "../../../src/lib/workflow/handoff.ts";
import { sealSpec } from "../../../src/lib/workflow/spec.ts";
import fixture from "./fixtures.json";

async function setup() {
  const spec = await sealSpec(fixture.spec);
  const input: HandoffInput = {
    spec, asOf: fixture.asOf, evidenceSha256: fixture.evidenceSha256, scopes: fixture.scopes as HandoffInput["scopes"],
  };
  const records = structuredClone(fixture.searchRecords);
  const packet = await buildHandoffPacket(input, spec, records);
  if (!packet) throw new Error("Expected the synthetic P06 packet.");
  const candidate = { ...structuredClone(fixture.evaluator), binding: { ...packet.binding } };
  return { spec, input, records, packet, candidate };
}

describe("P06 handoff", () => {
  it("seals one dated issue per jurisdiction and activity with the common packet digest", async () => {
    const { spec, packet } = await setup();
    expect(packet.binding.specSha256).toBe(spec.specSha256);
    expect(packet.binding.packetSha256).toBe(fixture.expectedPacketSha256);
    expect(packet.issues.map(({ issueId }) => issueId)).toEqual(["US/manufacture", "TH/sale", "US/sale", "GB/import"]);
    expect(packet.issues.every(({ asOf }) => asOf === fixture.asOf)).toBe(true);
    expect(packet.legalClearanceIssued).toBe(false);
  });

  it("keeps the original evidence and separates snapshot observations from register review", async () => {
    const { packet } = await setup();
    const issue = packet.issues[0];
    const [observed, simulation] = issue.candidates;
    expect(observed).toMatchObject({
      label: "observed", identity: { publicationId: "FIXTURE-US-01", applicationId: null },
      claim: { claimNumber: "2", claimLocator: "claims/2", originalSpan: fixture.scopes[0].candidates[0].originalSpan },
      dependency: { parentClaimNumber: "1", parentClaimLocator: null },
      familyId: "FIXTURE-FAMILY-01",
      register: [{ observedOn: "2026-02-21", traceId: "FIXTURE/us-register", label: "UNVERIFIED" }],
      registerGap: null,
    });
    expect(simulation).toMatchObject({ label: "scenario", registerGap: "NO_DATED_REGISTER_EVIDENCE" });
    expect(issue.checks).toEqual({
      legalStatus: "UNVERIFIED", expiry: "UNVERIFIED", extensions: "UNVERIFIED", thaiCounterparts: null,
    });
  });

  it("shows Thai evidence gaps, linked spec owners, and DIP and RA referrals", async () => {
    const { packet } = await setup();
    expect(packet.issues[1]).toMatchObject({
      candidates: [], candidateGap: "NO_ADMITTED_CANDIDATE", registerGap: "NO_DATED_REGISTER_EVIDENCE",
      specFields: [{ field: "jurisdiction", value: "TH", missingOwner: null },
        { field: "channel", value: null, missingOwner: "Market analyst" }],
      checks: { thaiCounterparts: "UNVERIFIED" },
    });
    expect(packet.issues[1].questions).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "TH_COUNTERPART", owner: "FTO_EVALUATOR", nextSource: "TH_DIP", label: "human-pending" }),
      expect.objectContaining({ id: "TH_FILING", owner: "REGULATORY_AFFAIRS", nextSource: "TH_FDA", label: "human-pending" }),
    ]));
  });

  it("retains exact P05 scope and distinguishes record gaps from zero hits", async () => {
    const { input, spec, records, packet } = await setup();
    expect(packet.issues[0].searchRows).toEqual(records[0].rows.slice(0, 2));
    expect(packet.issues[1].searchRows?.map(({ state, hitCount }) => [state, hitCount]))
      .toEqual([["BLOCKED_SOURCE", null], ["NOT_RUN_QUERY", null]]);
    expect(packet.issues[2].searchRows).toEqual(packet.issues[0].searchRows);
    expect(packet.issues[3]).toMatchObject({ searchRows: [], searchGap: "NO_RECORDED_SCOPE" });
    const absent = await buildHandoffPacket(input, spec, []);
    expect(absent?.issues[0]).toMatchObject({ searchRows: null, searchGap: "SEARCH_RECORD_UNAVAILABLE" });
    const excluded = await buildHandoffPacket({
      ...input, scopes: [{ ...input.scopes[3], jurisdiction: "CA" }],
    }, spec, records);
    expect(excluded?.issues[0].searchRows?.[0]).toMatchObject({ state: "EXCLUDED_MARKET", hitCount: null });
  });

  it("rejects duplicate scopes, empty field links and another spec", async () => {
    const { input, spec, records } = await setup();
    for (const invalid of [
      { ...input, scopes: [...input.scopes, input.scopes[0]] },
      { ...input, scopes: [{ ...input.scopes[0], specFields: [] }] },
      { ...input, spec: { ...input.spec, version: "2" } },
      { ...input, evidenceSha256: "malformed" },
    ]) {
      expect(await buildHandoffPacket(invalid, spec, records)).toBeNull();
    }
  });

  it("rejects invalid calendar days, post-cutoff evidence and US observations in a Thai scope", async () => {
    const { input, spec, records } = await setup();
    const [scope] = input.scopes;
    const [candidate] = scope.candidates;
    expect(await buildHandoffPacket({ ...input, asOf: "2026-02-29" }, spec, records)).toBeNull();
    expect(await buildHandoffPacket({ ...input, scopes: [{ ...scope, jurisdiction: "TH" }] }, spec, records)).toBeNull();
    expect(await buildHandoffPacket({
      ...input, scopes: [{ ...scope, candidates: [{ ...candidate, register: [{
        observedOn: "2026-03-02", traceId: "FIXTURE/future",
      }] }] }],
    }, spec, records)).toBeNull();
    records[0].rows[0].executedOn = "2026-03-02";
    expect(await buildHandoffPacket(input, spec, records)).toBeNull();
  });

  it("accepts dated adequacy returns and rejects spec-only and packet-only staleness", async () => {
    const { input, spec, records, packet, candidate } = await setup();
    expect(await validateHandoffReturn(candidate, packet, packet.binding)).toEqual({ accepted: true });
    const nextPacket = await buildHandoffPacket({ ...input, evidenceSha256: "b".repeat(64) }, spec, records);
    expect(nextPacket?.binding.specSha256).toBe(packet.binding.specSha256);
    expect(nextPacket?.binding.packetSha256).not.toBe(packet.binding.packetSha256);
    const changed = await sealSpec({ ...fixture.spec, presentation: { ...fixture.spec.presentation, strength: "10 mg" } });
    for (const current of [null, nextPacket!.binding, { ...packet.binding, specSha256: changed.specSha256 }]) {
      expect(await validateHandoffReturn(candidate, packet, current)).toEqual({ accepted: false, reason: "STALE_BINDING" });
    }
    const stalePacket = { ...candidate, binding: nextPacket!.binding };
    expect(await validateHandoffReturn(stalePacket, packet, nextPacket!.binding)).toEqual({
      accepted: false, reason: "STALE_BINDING",
    });
  });

  it("requires an exact issue inventory and valid open-question references", async () => {
    const { packet, candidate } = await setup();
    const [first, ...rest] = candidate.issues;
    for (const invalid of [
      { ...candidate, reviewedOn: "2026-03-01" },
      { ...candidate, reviewedOn: "2026-04-31" },
      { ...candidate, reviewerId: "\u200b" },
      { ...candidate, legalClearanceIssued: true },
      { ...candidate, issues: rest },
      { ...candidate, issues: [first, first, ...rest.slice(1)] },
      { ...candidate, issues: [{ ...first, disposition: "CLEARED" }, ...rest] },
      { ...candidate, issues: [{ ...first, openQuestionIds: ["UNKNOWN"] }, ...rest] },
      { ...candidate, issues: [{ ...first, openQuestionIds: ["TH_FILING", "TH_FILING"] }, ...rest] },
    ]) {
      expect(await validateHandoffReturn(invalid, packet, packet.binding)).toEqual({
        accepted: false, reason: "INVALID_RETURN",
      });
    }
  });

  it("detects altered packet contents and isolates admitted inputs from packet changes", async () => {
    const { packet, records, candidate } = await setup();
    records[0].rows[0].traceIds[0] = "FIXTURE/replaced";
    expect(await validateHandoffReturn(candidate, packet, packet.binding)).toEqual({ accepted: true });
    expect(await validateHandoffReturn(candidate, { ...packet, asOf: "2026-03-01" }, packet.binding))
      .toEqual({ accepted: false, reason: "INVALID_PACKET" });
  });
});
