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
    expect(scientific.edition.id).toBe("mw-g3-c/5");
    expect(scientific.rows.filter((row) => row.kind === "assay" && row.synthetic === false)).toHaveLength(190);
    expect(scientific.rows.filter((row) => row.scientificReference === true)).toHaveLength(2);
    expect(scientific.rows.filter((row) => row.kind === "trial" && row.synthetic !== true)).toHaveLength(14);
    expect(scientific.rows).toContainEqual(expect.objectContaining({ id: "demo-trial", hasResults: false }));
    expect((scientific as unknown as { memberCoverage?: Record<string, Record<string, unknown>> })
      .memberCoverage?.["trials.json"]).toMatchObject({
      coverageState: "CAPTURED-SCOPED", asOf: "2026-12-20",
    });
    const current = await client.g3.readModule({ ...base, module: "patent" });
    expect(current.rows.filter((row) => row.kind === "usGrant")).toHaveLength(3);
    expect(current.rows).toContainEqual(expect.objectContaining({ id: "fictional-timeline",
      listedDate: "2030-03-15", supersedes: { edition: "patent-fixture/1", listedDate: "2030-01-15",
        sourceId: "fictional-listing/2026-11-29" } }));
    const earlier = await client.g3.readModule({ ...base, module: "patent", evidenceCutoff: "2026-11-29" });
    expect(earlier.rows).toContainEqual(expect.objectContaining({ id: "fictional-timeline", listedDate: "2030-01-15" }));
    const historic = await client.g3.readModule({ ...base, module: "patent", evidenceCutoff: "2014-01-01" });
    expect(historic).toMatchObject({ status: "unavailable", rows: [], sources: [], openTasks: [] });
  });

  it("uses the ordinary local action path and reopens only the dependent review", async () => {
    const client = backend();
    const summary = await client.summary();
    const query: ModuleQuery = { drugId, module: "fto", release: summary.release_id,
      cutoff: summary.cutoff, evidenceCutoff: "2026-11-29", territory: "TH", horizon: 24 };
    const earlier = await client.g3.readModule(query);
    const reviewed = earlier.rows.filter((row) => row.id.startsWith("fictional-feature-"));
    expect(reviewed).toHaveLength(2);
    for (const { id: rowId, revision } of reviewed) {
      const payload = { rowId, revision, role: "Counsel" };
      expect(await client.g3.runLocalAction({ module: "fto", action: "verify", payload })).toHaveProperty("ok", true);
      expect(await client.g3.runLocalAction({ module: "fto", action: "lock", payload })).toHaveProperty("ok", true);
    }
    const next = await client.g3.readModule({ ...query, evidenceCutoff: undefined });
    const status = (id: string) => next.rows.find((row) => row.id === id)?.reviewStatus;
    expect(status("fictional-feature-a")).toBe("reopened");
    expect(status("fictional-feature-b")).toBe("locked");
  });
});
