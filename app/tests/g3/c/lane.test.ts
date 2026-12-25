import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { FTO_DISCLAIMER, type LaneContext, type LocalActionName, type LocalRecords,
  type ModuleQuery } from "../../../src/lib/g3";
import { adapter, diffPatentEditions } from "../../../src/lib/g3/c";
import patent from "../../../../data-pack/g3/c/patent.json";
import editions from "../../../../data-pack/g3/c/patent-editions.json";
import scientific from "../../../../data-pack/g3/c/scientific-fixture.json";
import fto from "../../../../data-pack/g3/c/fto-fixture.json";

const draft = "2026-11-29";
const revised = "2026-11-30";
const latest = "2026-12-20";
const drugId = "U:U188XYD42P";
const context: LaneContext = {
  edition: { id: "mw-g3-c/5", baseDigest: "base", asOf: latest },
  members: { "patent.json": patent, "patent-editions.json": editions,
    "scientific-fixture.json": scientific, "fto-fixture.json": fto },
};
const prior = { ...context, edition: { ...context.edition, asOf: draft } };
let store: Map<string, unknown>;
let records: LocalRecords;

beforeEach(() => {
  store = new Map();
  records = { get: (key) => store.get(key), set: (key, value) => void store.set(key, value),
    remove: (key) => void store.delete(key) };
});

function read(module: ModuleQuery["module"], cutoff = revised, territory = "TH", id?: string) {
  return adapter.readModule({ module, cutoff, territory, release: "track-a-20261127", horizon: 24,
    ...(id ? { drugId: id } : {}) }, context, records);
}

function act(action: LocalActionName, rowId: string, revision: unknown, edition = context,
             role = "Patent analyst") {
  return adapter.runLocalAction!({ module: "fto", action,
    payload: { at: "2026-12-25T08:12:30Z", reviewer: "Reviewer", rowId, revision, role, privateNote: "PRIVATE_TEST_SENTINEL" } }, edition, records);
}

function find(id: string, cutoff = revised) {
  const row = read("fto", cutoff, "TH", drugId).rows.find((value) => value.id === id);
  if (!row) throw new Error("Missing fixture row " + id);
  return row;
}

describe("lane C evidence projection", () => {
  it("keeps both identities, two routes and the no-results trial in the scientific sample", () => {
    const view = read("scientific", revised, "TH", drugId);
    const assays = view.rows.filter((row) => row.kind === "assay");
    expect(assays.map(({ moleculeId, parentMoleculeId, target, assayUnit }) =>
      [moleculeId, parentMoleculeId, target, assayUnit])).toEqual([
      ["fictional-base", null, "DNA gyrase", "nM"],
      ["fictional-salt", "fictional-base", "DNA gyrase", "nM"],
    ]);
    expect(view.rows.filter((row) => row.kind === "presentation").map(({ route, strength }) =>
      [route, strength])).toEqual([["oral", "400 mg (base equivalent)"], ["ophthalmic", "0.5% (base equivalent)"]]);
    expect(view.rows.find((row) => row.kind === "trial")).toMatchObject({
      route: "oral", presentationId: "demo-tablet", design: "Randomized parallel assignment",
      population: "Adults", endpoint: "Time to predefined clinical response",
      hasResults: false, efficacyEstimate: null,
    });
    expect(view.openTasks).toEqual([expect.objectContaining({ owner: "R&D" })]);
    const current = read("scientific", latest, "TH", drugId);
    expect(current.memberCoverage?.["trials.json"]).toMatchObject({
      coverageState: "CAPTURED-SCOPED", asOf: latest,
      termsUrl: "https://clinicaltrials.gov/terms-conditions",
    });
    expect(read("scientific", revised).memberCoverage).toBeUndefined();
    expect(read("scientific", draft).memberCoverage).toBeUndefined();
    expect(JSON.stringify(view)).not.toContain("plantCapability");
  });

  it("projects archived ChEMBL facts beside two independent FDA presentation references", () => {
    const load = (member: string): unknown => JSON.parse(readFileSync(
      new URL("../../../../data-pack/g3/c/" + member, import.meta.url), "utf8"));
    const release: LaneContext = { ...context, members: { ...context.members,
      "chembl.json": load("chembl.json"), "orange-book.json": load("orange-book.json") } };
    const view = adapter.readModule({ module: "scientific", drugId, cutoff: revised, territory: "TH",
      release: "track-a-20261127", horizon: 24 }, release);
    expect(view.rows.filter((row) => row.kind === "molecule").map((row) => [
      row.moleculeId, row.parentMoleculeId,
    ])).toEqual([["CHEMBL32", null], ["CHEMBL1200735", "CHEMBL32"]]);
    expect(view.rows.filter((row) => row.kind === "assay" && row.synthetic === false)).toHaveLength(190);
    expect(view.sources).toEqual(expect.arrayContaining([
      expect.objectContaining({ sourceId: "chembl37/CHEMBL32", license: "CC BY-SA 3.0",
        termsUrl: "https://www.ebi.ac.uk/chembl/downloads", coverageState: "CAPTURED-SCOPED" }),
      expect.objectContaining({ sourceId: "demo-trial", license: "Apache-2.0", coverageState: "NOT_RUN" }),
      expect.objectContaining({ sourceId: "fda-orange-book/products/30391", license: "FDA structured facts",
        termsUrl: "https://www.fda.gov/about-fda/about-website/website-policies", coverageState: "CAPTURED-SCOPED" }),
    ]));
    expect(view.rows.filter((row) => row.scientificReference === true).map((row) => [
      row.territory, row.route, row.strength,
    ])).toEqual([["US", "ophthalmic", "EQ 0.5% BASE"], ["US", "oral", "EQ 400MG BASE"]]);
  });

  it("replays 17 exact US grants across six unresolved Thai cases with scoped sources", () => {
    const view = read("patent");
    const leads = view.rows.filter((row) => row.kind === "usGrant");
    const lookups = view.rows.filter((row) => row.kind === "thaiLookup");
    expect(leads).toHaveLength(17);
    expect(new Set(leads.map((row) => row.drugId)).size).toBe(6);
    expect(lookups).toHaveLength(6);
    for (const lead of leads) {
      expect(lead.publicationNumber).toMatch(/^US\d+(?:A|B[12])$/);
      const family = lead.family as { thaiLookupId: string; priorityLinks: string[] };
      expect(family.priorityLinks.length).toBeGreaterThan(0);
      expect(lookups.find((row) => row.id === family.thaiLookupId)).toMatchObject({
        publicationNumber: null, patentStatus: "unresolved", registrationStatus: "unresolved",
      });
    }
    const one = read("patent", revised, "TH", drugId);
    expect(one.rows.every((row) => row.drugId === drugId)).toBe(true);
    expect(one.sources.every((source) => source.synthetic || source.sourceId.startsWith("U188XYD42P/"))).toBe(true);
  });

  it("keeps historic rows and returns a one-row edition diff", () => {
    const dates = [draft, revised].map((date) => read("patent", date, "US", drugId).rows
      .find((row) => row.id === "fictional-timeline")?.listedDate);
    expect(dates).toEqual(["2030-01-15", "2030-03-15"]);
    expect(diffPatentEditions(context, "patent-fixture/1", "patent-fixture/2")).toEqual([
      { id: "fictional-timeline", before: expect.objectContaining({ listedDate: dates[0] }),
        after: expect.objectContaining({ listedDate: dates[1] }) },
    ]);
    const earlier = read("patent", "2026-11-27", "US", drugId);
    expect(earlier.rows).toEqual([]);
    expect(earlier.sources).toEqual([]);
    expect(earlier.openTasks).toEqual([]);
  });
});

describe("scoped FTO actions", () => {
  it("rejects an ophthalmic order as tablet support and retains both public sources", async () => {
    const row = find("ophthalmic-scope");
    const view = read("fto", revised, "TH", drugId);
    expect(row).toMatchObject({ reviewStatus: "rejected", route: "oral", evidenceRoute: "ophthalmic",
      disclaimer: FTO_DISCLAIMER });
    const sourceIds = row.sourceIds as string[];
    expect(view.sources.filter(({ sourceId }) => sourceIds.includes(sourceId))).toHaveLength(2);
    expect(await act("verify", row.id, row.revision)).toMatchObject({
      ok: false, errors: [{ code: "verification_blocked", rowId: row.id }],
    });
  });

  it("requires a missing parent lookup before verification", async () => {
    const row = find("fictional-parent-gap");
    expect(row).toMatchObject({ originalClaimNumber: "8", parentClaimNumber: "7",
      reviewAction: "lookup-parent", synthetic: true });
    expect(read("fto").openTasks).toContainEqual(expect.objectContaining({
      id: "review/fictional-parent-gap", rowId: row.id, label: "Locate the original parent claim",
      labelKey: "fto.parent-missing",
    }));
    expect(await act("verify", row.id, row.revision)).toHaveProperty("ok", false);
  });

  it("exports only the assigned unresolved Thai referral with its sources", async () => {
    const row = find("unresolved-thai");
    expect(await act("assign", row.id, row.revision, context, "Counsel")).toHaveProperty("ok", true);
    const result = await act("exportReferral", row.id, row.revision);
    expect(result).toMatchObject({ ok: true, data: { rowId: row.id, territory: "TH", status: "unresolved",
      task: { id: "review/unresolved-thai", owner: "Counsel", labelKey: "fto.unresolved" },
      disclaimer: FTO_DISCLAIMER, sources: [expect.objectContaining({
        coverageState: "SOURCE-UNAVAILABLE", license: null, termsUrl: null,
      })] } });
    expect(JSON.stringify(result)).not.toContain("PRIVATE_TEST_SENTINEL");
    expect(JSON.stringify(result)).not.toContain("originalClaimSpan");
  });

  it("locks only a verified revision and reopens exactly the changed dependency", async () => {
    for (const id of ["fictional-feature-a", "fictional-feature-b"]) {
      const row = find(id, draft);
      expect(await act("lock", id, row.revision, prior)).toMatchObject({
        ok: false, errors: [{ code: "verification_required" }],
      });
      expect(await act("verify", id, row.revision, prior)).toMatchObject({
        ok: true, data: { reviewStatus: "verified" },
      });
      expect(await act("lock", id, row.revision, prior)).toMatchObject({
        ok: true, data: { reviewStatus: "locked" },
      });
    }
    expect(find("fictional-feature-a")).toMatchObject({ reviewStatus: "reopened", lockedAt: null });
    expect(find("fictional-feature-b")).toMatchObject({ reviewStatus: "locked", lockedAt: draft });
    expect(find("fictional-feature-a", draft).reviewStatus).toBe("locked");
    expect(await act("verify", "fictional-feature-a", find("fictional-feature-a", draft).revision))
      .toMatchObject({ ok: false, errors: [{ code: "stale_revision" }] });
  });

  it("isolates review by base and explicitly removes local history", async () => {
    const row = find("fictional-feature-b");
    await act("verify", row.id, row.revision);
    const other = { ...context, edition: { ...context.edition, baseDigest: "other" } };
    expect(await act("lock", row.id, row.revision, other)).toHaveProperty("ok", false);
    expect(await act("remove", row.id, row.revision)).toMatchObject({
      ok: true, data: { reviewStatus: "unreviewed" },
    });
    expect(store.size).toBe(0);
  });
});
