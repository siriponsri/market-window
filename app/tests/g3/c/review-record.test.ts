import { beforeEach, describe, expect, it } from "vitest";
import { adapter } from "../../../src/lib/g3/c";
import type { LaneContext, LocalActionName, LocalRecords, ModuleQuery } from "../../../src/lib/g3";
import fto from "../../../../data-pack/g3/c/fto-fixture.json";

const at = "2026-12-25T08:12:30.000Z";
const context: LaneContext = {
  edition: { id: "mw-g3-c/5", baseDigest: "base", asOf: "2026-12-20" },
  members: { "fto-fixture.json": fto },
};
let values: Map<string, unknown>;
let storage: LocalRecords;
beforeEach(() => {
  values = new Map();
  storage = { get: key => values.get(key), set: (key, value) => void values.set(key, value),
    remove: key => void values.delete(key) };
});
function row(cutoff = "2026-11-30") {
  const query: ModuleQuery = { module: "fto", cutoff, territory: "TH", release: "track-a-20261127", horizon: 24 };
  const found = adapter.readModule(query, context, storage).rows.find(item => item.id === "fictional-feature-a");
  if (!found) throw new Error("Missing review fixture");
  return found;
}
function run(action: LocalActionName, patch: Record<string, unknown> = {}) {
  const current = row();
  return adapter.runLocalAction!({ module: "fto", action, payload: {
    rowId: current.id, revision: current.revision, role: "Counsel", reviewer: "  Reviewer  ", at, ...patch,
  } }, context, storage);
}

describe("C1 review record", () => {
  it("requires a valid UTC time and reviewer for review actions", async () => {
    for (const action of ["verify", "lock", "flag", "unflag", "signoff"] as const) {
      expect(await run(action, { at: "2026-12-25T08:12:30+00:00" })).toMatchObject({
        ok: false, errors: [{ code: "invalid_time", field: "at" }],
      });
      expect(await run(action, { reviewer: "  " })).toMatchObject({
        ok: false, errors: [{ code: "invalid_reviewer", field: "reviewer" }],
      });
    }
  });

  it("records the reviewer and clock separately from the evidence date", async () => {
    expect(await run("verify")).toMatchObject({ ok: true, data: {
      reviewStatus: "verified", verifiedAt: "2026-12-20", verifiedByName: "Reviewer", verifiedOn: at,
    } });
    expect(await run("lock")).toMatchObject({ ok: true, data: {
      reviewStatus: "locked", lockedAt: "2026-12-20", lockedByName: "Reviewer", lockedOn: at,
    } });
  });

  it("keeps a sign-off that another window saved until the caller has seen it", async () => {
    await run("verify");
    await run("lock");
    const fields = { question: "First", recipient: "Counsel", gaps: "None" };
    await run("signoff", fields);
    expect(await run("signoff", { ...fields, question: "Second" })).toMatchObject({
      ok: false, errors: [{ code: "signoff_changed", field: "revision" }],
    });
    expect(row()).toMatchObject({ signoff: { question: "First" } });
    expect(await run("signoff", { ...fields, question: "Second", replaces: at })).toMatchObject({
      ok: true, data: { signoff: { question: "Second" } },
    });
  });

  it("withdraws a sign-off when flagged and reopens the review after resolving it", async () => {
    await run("verify");
    await run("lock");
    expect(await run("signoff", { question: " Scope ", recipient: " Counsel ", gaps: " None " }))
      .toMatchObject({ ok: true, data: { signoff: { by: "Counsel", byName: "Reviewer", on: at,
        question: "Scope", recipient: "Counsel", gaps: "None" } } });
    expect(await run("flag", { reason: " Source dispute " })).toMatchObject({ ok: true, data: {
      reviewStatus: "flagged", reviewAction: "resolve-flag", flagReason: "Source dispute",
      flaggedBy: "Counsel", flaggedByName: "Reviewer", flaggedOn: at,
    } });
    expect(row().signoff == null).toBe(true);
    expect(JSON.stringify(await run("exportReferral"))).not.toContain("Source dispute");
    expect(await run("unflag")).toMatchObject({ ok: true, data: { reviewStatus: "reopened" } });
    expect(JSON.stringify([...values.values()])).toContain("Source dispute");
    expect(JSON.stringify([...values.values()])).toContain("Scope");
  });

  it("loads an older locked review with evidence dates and no actor details", async () => {
    await run("verify");
    await run("lock");
    const [key] = values.keys();
    values.set(key, [{
      revision: row().revision, owner: "Counsel",
      verifiedBy: "Counsel", verifiedAt: "2026-12-20",
      lockedBy: "Counsel", lockedAt: "2026-12-20",
    }]);
    expect(row()).toMatchObject({
      reviewStatus: "locked", verifiedAt: "2026-12-20", lockedAt: "2026-12-20",
      verifiedByName: null, verifiedOn: null, lockedByName: null, lockedOn: null,
    });
  });

  it("rejects invalid reasons and sign-off fields", async () => {
    expect(await run("flag", { reason: "no" })).toMatchObject({
      ok: false, errors: [{ code: "invalid_reason", field: "reason" }],
    });
    await run("verify");
    await run("lock");
    for (const field of ["question", "recipient", "gaps"]) {
      expect(await run("signoff", { question: "Scope", recipient: "Counsel", gaps: "None", [field]: " " }))
        .toMatchObject({ ok: false, errors: [{ code: "invalid_signoff", field }] });
    }
  });
});
