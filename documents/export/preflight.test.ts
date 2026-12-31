import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { expect, it } from "vitest";
import pins from "../../app/pins.json";
import { webBackend } from "../../app/src/lib/backend.ts";
import { openPack, type ReadFile } from "../../app/src/lib/packReader.ts";
import { EVIDENCE_MODULES, type ModuleId, type ModuleView } from "../../app/src/lib/g3/index.ts";
import { baseEdition, defaultModuleTerritory, openSidecar } from "../../app/src/lib/g3/a/registry.ts";
import { buildG3Base } from "../../app/src/lib/commandViews.ts";
import { sourceName } from "../../app/src/lib/sourceNames.ts";

function input(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name}`);
  return value;
}

const disk = (dir: string): ReadFile => async (name, maxBytes) => {
  const bytes = readFileSync(join(dir, name));
  if (bytes.length > maxBytes) throw new Error(`Member exceeds reader limit: ${name}`);
  return bytes;
};

it("exports public app projections and verifies their JSON round trip", async () => {
  const read = disk(input("MW_DOCS_PACK"));
  const g3 = disk(input("MW_DOCS_G3"));
  const out = input("MW_DOCS_JSON");
  const pack = await openPack(read, Object.values(pins.packs));
  expect(pack.metadata.kind).toBe("track_a");
  for (const lane of ["a", "b", "c"] as const) {
    expect(await openSidecar(g3, pins.g3, lane, baseEdition(pack)), lane).not.toBeNull();
  }
  const noLocalWrites = () => ({ get: () => undefined, set: () => { throw Error("Read only"); },
    remove: () => { throw Error("Read only"); } });
  const app = webBackend(read, undefined, undefined, g3, noLocalWrites);
  const summary = await app.summary();
  const project = async (module: ModuleId, horizon: 12 | 24, drugId?: string) => {
    const view = await app.g3.readModule({ module, horizon, drugId, release: summary.release_id,
      cutoff: summary.cutoff, territory: defaultModuleTerritory(module) });
    if (view.status === "incompatible" || view.openTasks.some(task => task.id.startsWith("sidecar/"))) {
      throw new Error(`Missing or incompatible projection: ${module}, ${drugId ?? horizon}`);
    }
    return view;
  };
  const publishers = (views: ModuleView[]) => Object.fromEntries(views.flatMap(view =>
    view.sources.map(source => [source.sourceId, sourceName(source)])));
  mkdirSync(out, { recursive: true });
  function save(name: string, data: unknown) {
    const path = join(out, name + ".json");
    const encoded = JSON.stringify(data);
    if (/"synthetic":true|"label":"synthetic"/i.test(encoded)) throw Error(`Synthetic evidence: ${name}`);
    writeFileSync(path, encoded + "\n");
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual(data);
  }
  for (const { drug_id } of pack.identities) {
    const dossier = await app.dossier(drug_id);
    if (!dossier) throw Error(`Missing dossier: ${drug_id}`);
    const views = await Promise.all(EVIDENCE_MODULES.map(module => project(module, 24, drug_id)));
    save(createHash("sha256").update(drug_id).digest("hex"), { dossier, modules: Object.fromEntries(views.map(view => [view.module, view])),
      publishers: publishers(views) });
  }
  // This ID has a named historical replay and direct current evidence routes, but no Track A rank.
  const replayId = "U:U188XYD42P";
  if (process.env.MW_DOCS_REPLAY && !pack.index.has(replayId)) {
    const historicalApp = webBackend(read, disk(process.env.MW_DOCS_REPLAY), undefined, g3, noLocalWrites);
    const replay = await historicalApp.replayCase(replayId);
    if (!replay) throw Error("Missing pinned moxifloxacin replay");
    const views = await Promise.all(EVIDENCE_MODULES.map(module => project(module, 24, replayId)));
    save(createHash("sha256").update(replayId).digest("hex"), { replay, summary, drug: {
      drug_id: replayId, display_name: "MOXIFLOXACIN",
    }, modules: Object.fromEntries(views.map(view => [view.module, view])), publishers: publishers(views) });
  }
  for (const horizon of [12, 24] as const) {
    const portfolio = await project("portfolio", horizon);
    const base = buildG3Base(pack, { module: "portfolio", horizon, territory: "TH", release: summary.release_id, cutoff: summary.cutoff });
    save(`portfolio-${horizon}`, { summary, horizon, portfolio, ranks: base.ranks, capacity: base.capacity, publishers: publishers([portfolio]) });
  }
}, 120_000);
