import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { webBackend } from "../../../src/lib/backend";
import type { LocalRecords, ModuleQuery } from "../../../src/lib/g3";
import { dirReader, FULL_PACK_DIR } from "../../helpers";
import pins from "../../../pins.json";

const sidecar = fileURLToPath(new URL("../../../../data-pack/g3", import.meta.url));
const drugId = "U:U188XYD42P";

function backend() {
  const map = new Map<string, unknown>();
  const records: LocalRecords = {
    get: (key) => map.get(key), set: (key, value) => void map.set(key, value),
    remove: (key) => void map.delete(key),
  };
  return webBackend(dirReader(FULL_PACK_DIR), undefined, undefined, dirReader(sidecar), () => records);
}

describe("G3 lane compatibility", () => {
  it.each(["a", "b", "c"])("lane %s names every current pack by its full digest", (lane) => {
    const descriptor = JSON.parse(readFileSync(`${sidecar}/${lane}/manifest.json`, "utf8"));
    const { "historical-replay-v1": _replay, ...packs } = pins.packs;
    expect([...descriptor.compatibleBaseDigests].sort()).toEqual(Object.values(packs).sort());
  });
});

describe.skipIf(!FULL_PACK_DIR)("registered G3C web commands", () => {
  it("opens verified current Scientific and Patent views and preserves the earlier cutoff", async () => {
    const client = backend();
    const summary = await client.summary();
    const base = { drugId, release: summary.release_id, cutoff: summary.cutoff, territory: "TH", horizon: 24 } as const;
    const scientific = await client.g3.readModule({ ...base, module: "scientific" });
    expect(scientific.status).toBe("partial");
    expect(scientific.edition.id).toBe("mw-g3-c/8");
    expect(scientific.rows.filter((row) => row.kind === "assay" && row.synthetic === false)).toHaveLength(190);
    expect(scientific.rows.filter((row) => row.scientificReference === true)).toHaveLength(2);
    expect(scientific.rows.filter((row) => row.kind === "trial" && row.synthetic !== true)).toHaveLength(14);
    expect(scientific.rows.filter((row) => row.synthetic === true)).toEqual([]);
    expect(scientific.sources.filter((source) => source.synthetic === true)).toEqual([]);
    expect((scientific as unknown as { memberCoverage?: Record<string, Record<string, unknown>> })
      .memberCoverage?.["trials.json"]).toMatchObject({
      coverageState: "CAPTURED-SCOPED", asOf: "2026-12-20",
    });
    const current = await client.g3.readModule({ ...base, module: "patent" });
    expect(current.rows.filter((row) => row.kind === "usGrant")).toHaveLength(3);
    expect(current.rows.filter((row) => row.synthetic === true)).toEqual([]);
    const earlier = await client.g3.readModule({ ...base, module: "patent", evidenceCutoff: "2026-11-29" });
    expect(earlier.rows.filter((row) => row.synthetic === true)).toEqual([]);
    const historic = await client.g3.readModule({ ...base, module: "patent", evidenceCutoff: "2014-01-01" });
    expect(historic).toMatchObject({ status: "unavailable", rows: [], sources: [], openTasks: [] });
  });

  it("reads the prepared studies and mechanisms from their capture date", async () => {
    const client = backend();
    const summary = await client.summary();
    const query: ModuleQuery = { drugId: "U:53AXN4NNHX", module: "scientific", release: summary.release_id,
      cutoff: summary.cutoff, territory: "TH", horizon: 24 };
    const view = await client.g3.readModule(query);
    const kind = (name: string) => view.rows.filter((row) => row.kind === name);
    expect(kind("molecule")).toEqual([expect.objectContaining({ moleculeId: "CHEMBL2108724", synthetic: false })]);
    expect(kind("mechanism")).toEqual([expect.objectContaining({ mechanism: "Glucagon-like peptide 1 receptor agonist" })]);
    expect(kind("trial").map((row) => [row.group, row.groupTotal])).toEqual(
      [...Array(5).fill(["be", 13]), ...Array(3).fill(["phase3", 151])]);
    expect(kind("trial").every((row) => row.processed === "2026-12-22")).toBe(true);
    const earlier = await client.g3.readModule({ ...query, evidenceCutoff: "2026-12-23" });
    expect(earlier.rows).toEqual([]);
  });

  it("reviews the real FTO rows and refuses a row without claim text", async () => {
    const client = backend();
    const summary = await client.summary();
    const query: ModuleQuery = { drugId: "U:53AXN4NNHX", module: "fto", release: summary.release_id,
      cutoff: summary.cutoff, territory: "TH", horizon: 24 };
    const view = await client.g3.readModule(query);
    expect(view.rows).toHaveLength(30);
    expect(view.rows.every((row) => row.synthetic === false)).toBe(true);
    const row = (id: string, from = view) => from.rows.find((entry) => entry.id === `U:53AXN4NNHX/${id}`)!;
    expect(row("TH")).toMatchObject({ reviewStatus: "unresolved", datedStatus: "not searched" });

    const act = (id: string, action: "verify" | "lock") => client.g3.runLocalAction({ module: "fto", action,
      payload: { at: "2026-12-25T08:12:30Z", reviewer: "Reviewer", rowId: row(id).id, revision: row(id).revision, role: "Counsel" } });
    const missing = row("US12778894");
    expect(missing).toMatchObject({ originalClaimSpan: null, sourceIds: ["fda-orange-book"],
      reviewStatus: "claim-missing", reviewAction: "lookup-claim" });
    expect(await act("US12778894", "verify")).toMatchObject({ ok: false, errors: [{ code: "verification_blocked" }] });

    const [first, second] = view.rows.filter((entry) => entry.reviewStatus === "unreviewed")
      .map((entry) => entry.id.split("/")[1]);
    expect(await act(first, "verify")).toHaveProperty("ok", true);
    expect(await act(first, "lock")).toHaveProperty("ok", true);
    const next = await client.g3.readModule(query);
    expect(row(first, next).reviewStatus).toBe("locked");
    expect(row(second, next).reviewStatus).toBe("unreviewed");
    const earlier = await client.g3.readModule({ ...query, evidenceCutoff: "2026-11-29" });
    expect(earlier).toMatchObject({ status: "unavailable", rows: [] });
  });
});
