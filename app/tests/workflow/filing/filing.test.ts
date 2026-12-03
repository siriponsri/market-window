import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { buildFilingChecklist } from "../../../src/lib/workflow/filing.ts";
import { bindSpec, sealSpec, type Binding, type SpecHeader, type SpecInput } from "../../../src/lib/workflow/spec.ts";

const fixture = JSON.parse(readFileSync(new URL("./cases.fixture.json", import.meta.url), "utf8"));
const input: SpecInput = fixture.spec;
let current: SpecHeader;

async function header(specInput: SpecInput): Promise<SpecHeader> {
  const spec = await sealSpec(specInput);
  const { caseId, specId, version, specSha256 } = spec;
  const binding: Binding = { caseId, specId, version, specSha256, packetSha256: fixture.packetSha256 };
  const result = bindSpec(spec, binding);
  if (!result) throw new Error("FIXTURE spec binding failed.");
  return result;
}

describe("P11 Thai filing FIXTURE parity", () => {
  beforeAll(async () => {
    expect(fixture.provenance).toBe("FIXTURE");
    current = await header(input);
  });

  it("keeps every filing check open even with a complete spec header", () => {
    expect(buildFilingChecklist(current, current, fixture.dueDates)).toEqual({
      state: "current",
      checklist: {
        jurisdiction: "TH",
        status: "OPEN",
        header: current,
        tasks: fixture.openChecks,
        lookups: fixture.lookups,
      },
    });
  });

  it("adds a task for each missing spec field and preserves explicit missing-field ownership", async () => {
    const missing = await header({
      ...input,
      presentation: { ingredient: null, strength: null, dosageForm: null, route: null },
      jurisdiction: null,
      channel: null,
      cutoff: null,
      owners: { "presentation.strength": "Formulation lead" },
    });
    expect(buildFilingChecklist(missing, missing, fixture.dueDates)).toEqual({
      state: "current",
      checklist: {
        jurisdiction: "TH",
        status: "OPEN",
        header: missing,
        tasks: [...fixture.expectedMissingTasks, ...fixture.openChecks],
        lookups: fixture.lookups,
      },
    });
    expect(missing.jurisdiction).toBeNull();
  });

  it("preserves a null due date when the caller has no dated task plan", () => {
    const result = buildFilingChecklist(current, current);
    expect(result.checklist?.tasks.every((task) => task.dueDate === null)).toBe(true);
  });

  it("withholds the Thai checklist for a verified non-Thai case", async () => {
    const us = await header({ ...input, jurisdiction: "US" });
    expect(buildFilingChecklist(us, us)).toEqual({ state: "OUT_OF_SCOPE", checklist: null });
  });

  it("withholds the checklist when a changed spec invalidates the pins", async () => {
    const newer = await header({ ...input, presentation: { ...input.presentation, strength: "20 mg" } });
    expect(buildFilingChecklist(current, newer)).toEqual({ state: "STALE", checklist: null });
  });

  it("withholds the checklist when the packet digest changes independently", () => {
    const newer = { ...current, packetSha256: "b".repeat(64) };
    expect(buildFilingChecklist(current, newer)).toEqual({ state: "STALE", checklist: null });
  });

  it("requires both independently resolved current and requested pins", () => {
    expect(buildFilingChecklist(null, current)).toEqual({ state: "STALE", checklist: null });
    expect(buildFilingChecklist(current, null)).toEqual({ state: "STALE", checklist: null });
    const invalid = { ...current, specSha256: "malformed" };
    expect(buildFilingChecklist(invalid, invalid)).toEqual({ state: "STALE", checklist: null });
  });
});
