import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  bindArtifact, bindSpec, bindingState, checkEvaluatorReturn, projectArtifact, projectSealedSpec, sealSpec,
  type Binding, type BindingState, type SharedSpec, type SpecInput,
} from "../../../src/lib/workflow/spec.ts";

type Packet = "original" | "replacement";

interface Fixture {
  provenance: "FIXTURE";
  packetDigests: Record<Packet, string>;
  sealedSpecSha256: string;
  artifactValue: { provenance: "FIXTURE"; quantity: number; reviewed: boolean };
  specs: {
    id: string;
    input: SpecInput;
    missingOwners: SharedSpec["missingOwners"];
    expectedPayload: [string, string, string, string, (string | null)[], unknown[]];
    specSha256: string;
  }[];
  scenarios: {
    id: string;
    currentSpec: string | null;
    currentPacket: Packet;
    change: Partial<Binding>;
    originalState: string;
    expectedState: BindingState;
    evaluatorAccepted: boolean;
  }[];
}

const fixture: Fixture = JSON.parse(readFileSync(new URL("./cases.fixture.json", import.meta.url), "utf8"));
const baseline = fixture.specs[0];
const makeBinding = ({ caseId, specId, version }: SpecInput, specSha256: string, packet: Packet): Binding =>
  ({ caseId, specId, version, specSha256, packetSha256: fixture.packetDigests[packet] });

describe("MW-RP-SPEC FIXTURE parity", () => {
  it("declares synthetic fixture provenance", () => {
    expect(fixture.provenance).toBe("FIXTURE");
    expect(fixture.artifactValue.provenance).toBe("FIXTURE");
  });

  it.each(fixture.specs)("seals $id with the canonical digest and owner gaps", async (example) => {
    const [ingredient, strength, dosageForm, route, jurisdiction, channel, cutoff] = example.expectedPayload[4];
    const expected = {
      caseId: example.input.caseId, specId: example.input.specId, version: example.input.version,
      specSha256: example.specSha256, presentation: { ingredient, strength, dosageForm, route },
      jurisdiction, channel, cutoff, missingOwners: example.missingOwners,
    };
    expect(await sealSpec(example.input)).toEqual(expected);
    // Transport object and owner-map order cannot change the digest.
    const reversed = <T extends object>(value: T): T =>
      Object.fromEntries(Object.entries(value).reverse()) as T;
    const reordered = reversed({ ...example.input, presentation: reversed(example.input.presentation),
      ...(example.input.owners && { owners: reversed(example.input.owners) }) });
    expect(await sealSpec(reordered)).toEqual(expected);
  });

  it.each(fixture.scenarios)("$id", async (example) => {
    const oldSpec = await sealSpec(baseline.input);
    const oldBinding = makeBinding(baseline.input, oldSpec.specSha256, "original");
    const recordedBinding = { ...oldBinding, ...example.change };
    const selected = fixture.specs.find(({ id }) => id === example.currentSpec);
    let header = null;
    if (selected) {
      const spec = await sealSpec(selected.input);
      header = bindSpec(spec, makeBinding(selected.input, spec.specSha256, example.currentPacket));
      expect(header).toEqual({ ...spec, packetSha256: fixture.packetDigests[example.currentPacket] });
    }
    const artifact = bindArtifact(recordedBinding, "FIXTURE-artifact", example.originalState, fixture.artifactValue);
    const stale = example.expectedState === "STALE";
    expect(projectArtifact(artifact, header)).toEqual({
      id: "FIXTURE-artifact", binding: recordedBinding, state: stale ? "STALE" : example.originalState,
      originalState: example.originalState, bindingState: example.expectedState,
      value: stale ? null : fixture.artifactValue,
    });
    expect(artifact).toEqual({
      id: "FIXTURE-artifact", binding: recordedBinding, state: example.originalState, value: fixture.artifactValue,
    });
    expect(checkEvaluatorReturn(recordedBinding, header)).toEqual(example.evaluatorAccepted
      ? { accepted: true } : { accepted: false, reason: "STALE_BINDING" });
  });

  it("carries the source spec pin and rejects a packet sealed against the local digest", async () => {
    const { packetSha256, ...reference } = makeBinding(baseline.input, fixture.sealedSpecSha256, "original");
    const imported = projectSealedSpec(reference, baseline.input);
    expect(imported.specSha256).toBe(fixture.sealedSpecSha256);
    expect(bindSpec(imported, { ...reference, packetSha256 })).toEqual({ ...imported, packetSha256 });
    const local = await sealSpec(baseline.input);
    expect(bindSpec(imported, makeBinding(baseline.input, local.specSha256, "original"))).toBeNull();
  });

  it("fails closed on absent and malformed bindings", async () => {
    const spec = await sealSpec(baseline.input);
    const valid = makeBinding(baseline.input, spec.specSha256, "original");
    const invalid = { ...valid, packetSha256: valid.packetSha256.toUpperCase() };
    expect(bindSpec(spec, invalid)).toBeNull();
    expect(bindingState(invalid, invalid)).toBe("STALE");
    expect(checkEvaluatorReturn(null, valid)).toEqual({ accepted: false, reason: "STALE_BINDING" });
    expect(() => bindArtifact(invalid, "FIXTURE-invalid", "REVIEWED", null)).toThrow("Invalid artifact");
  });

  it("rejects invalid dates, identities and imported pins", async () => {
    for (const cutoff of ["1900-02-29", "2024-02-29\n", "0000-01-01", "2024-04-31", "2024-W01"]) {
      await expect(sealSpec({ ...baseline.input, cutoff })).rejects.toThrow("Invalid spec cutoff.");
    }
    await expect(sealSpec({ ...baseline.input, caseId: "\u200b " })).rejects.toThrow("Invalid spec identity.");
    expect(() => projectSealedSpec({ ...baseline.input, specSha256: "bad" }, baseline.input))
      .toThrow("Invalid spec digest.");
  });
});
