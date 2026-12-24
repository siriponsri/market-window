import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { webBackend } from "../../../src/lib/backend.ts";
import { openPack } from "../../../src/lib/packReader.ts";
import { calculateStudio, DEFAULT_WEIGHTS, preference } from "../../../src/lib/g3/a/calculate.ts";
import { parsePortfolio } from "../../../src/lib/g3/a/portfolio.ts";
import { baseEdition, defaultModuleTerritory, frozenBase, MissingSidecar, moduleViewScope, openSidecar } from "../../../src/lib/g3/a/registry.ts";
import { EVIDENCE_MODULES, type LocalAction, type LocalRecords, type ModuleQuery } from "../../../src/lib/g3/index.ts";
import pins from "../../../pins.json";

const packDir = resolve("../data-pack/fixtures/replay-v1/default");
const sidecarDir = resolve("../data-pack/g3");
const reader = (dir: string) => async (file: string) => new Uint8Array(readFileSync(resolve(dir, file)));
const fixture = JSON.parse(readFileSync(resolve(sidecarDir, "a/studio.json"), "utf-8"));
const query: ModuleQuery = { module: "scout", territory: "TH", release: "fictional-replay", cutoff: "2014-01-01", horizon: 24 };

describe("portfolio", () => {
  it("preserves original physical lines, quoted Thai and retained invalid rows", () => {
    const text = 'ingredient,brand,form,note\r\nDrug,,tablet,"ไทย, ตัวอย่าง\r\nline ""3"""\r\nDrug,,tablet,a\r\n,X,,b\r\nDrug,,oral,c\r\n"invalid"bad,,,\r\nmissing,,,\r\n';
    const candidates = ["A", "B"].map((id) => ({
      id, names: id === "A" ? ["Drug"] : ["Another"], brands: ["X"], presentations: [{ form: "tablet" }],
    }));
    const result = parsePortfolio(text, candidates, "sheet");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.map(({ status, line }) => [status, line])).toEqual([
      ["known", 2], ["duplicate", 4], ["ambiguous", 5], ["conflict", 6], ["invalid", 7], ["unmatched", 8],
    ]);
    expect(result.data[0].fields.note).toBe('ไทย, ตัวอย่าง\r\nline "3"');
    expect(result.data[1].duplicateOf).toBe(2);
    expect(result.data[4].errors[0]).toMatchObject({ field: "csv", rowId: "sheet:7" });
  });
});

describe("Scout", () => {
  it("reproduces 65 and 40–65 with exact weights and unknown bounds", () => {
    const W = { numerator: 8, denominator: 10 };
    expect(preference(W, DEFAULT_WEIGHTS, 1, 0, "drug")).toEqual({ ok: true, data: { lower: 65, upper: 65, status: "complete" } });
    expect(preference(W, DEFAULT_WEIGHTS, null, 0, "drug")).toEqual({ ok: true, data: { lower: 40, upper: 65, status: "needs-evidence" } });
    expect(preference(null, DEFAULT_WEIGHTS, 1, 0, "drug")).toMatchObject({ data: { status: "ineligible", lower: null } });
    expect(preference(W, { ...DEFAULT_WEIGHTS, T: "0.249999" }, 1, 0, "drug")).toMatchObject({ errors: [{ field: "weights", rowId: "drug" }] });
  });

  it("uses the entire frozen denominator for a filtered dossier and preserves queue ties", async () => {
    const pack = await openPack(reader(packDir), Object.values(pins.packs));
    for (const horizon of [12, 24] as const) {
      const { ranks, capacity } = frozenBase(pack, { ...query, horizon, drugId: pack.identities[0].drug_id });
      const i = horizon === 12 ? 0 : 1;
      expect(ranks).toHaveLength(pack.identities.length);
      expect(capacity).toBe(pack.queues[i].capacity);
      for (const row of ranks) {
        expect(row.nativeRank).toBe(pack.m3Ranks[i].get(row.id));
        const below = ranks.filter((other) => other.native < row.native).length;
        expect(row.midrank).toEqual({ numerator: 2 * below + row.tieSize - 1, denominator: 8 });
      }
    }
  });
});

describe("Studio", () => {
  const base = fixture.scenarios[0];
  it("reproduces the base formula and refuses missing unit and mixed currency", () => {
    expect(calculateStudio(base)).toMatchObject({ data: { revenue: "100000", contribution: "40000",
      netAfterInvestment: "15000", simpleRoi: 0.75, breakEvenUnits: "625" } });
    expect(calculateStudio({ ...base, unitsPerMonth: null })).toMatchObject({ errors: [{ field: "unitsPerMonth", rowId: "base" }] });
    expect(calculateStudio({ ...base, currencies: { fixedCost: "USD" } })).toMatchObject({ errors: [{ field: "fixedCost" }] });
    expect(calculateStudio({ ...base, currencies: { fixedCost: "USD" },
      conversion: { date: "2027-01-01", from: "USD", rate: "2", appliesTo: ["fixedCost"] } })).toMatchObject({ data: { breakEvenUnits: "750" } });
  });
  it("distinguishes undefined ROI and unreachable break-even", () => {
    expect(calculateStudio({ ...base, investment: "0" })).toMatchObject({ data: { simpleRoi: null } });
    expect(calculateStudio({ ...base, unitPrice: "60" })).toMatchObject({ data: { breakEvenStatus: "unreachable", breakEvenUnits: null } });
    expect(calculateStudio(fixture.scenarios[1])).toMatchObject({ data: { breakEvenUnits: "962" } });
  });
});

describe("staged and private", () => {
  it("refuses changed sidecar bytes and treats a missing optional sidecar as unavailable", async () => {
    const pack = await openPack(reader(packDir), Object.values(pins.packs));
    const load = reader(sidecarDir);
    const edition = baseEdition(pack);
    await expect(openSidecar(load, pins.g3, "a", edition, query.cutoff)).resolves.toMatchObject({ edition: { id: "mw-g3-a-fixture/1" } });
    await expect(openSidecar(async (file) => file === "a/studio.json" ? new Uint8Array([0]) : load(file),
      pins.g3, "a", edition, query.cutoff)).rejects.toThrow(/mismatch/);
    await expect(openSidecar(async () => { throw new MissingSidecar(); }, pins.g3, "a", edition, query.cutoff)).resolves.toBeNull();
  });

  it("reopens imports, copies and preferences locally and excludes the sentinel from requests and default export", async () => {
    const recorded: string[] = [];
    const store = new Map<string, unknown>();
    const storage = (lane: string): LocalRecords => ({
      get: (key) => structuredClone(store.get(lane + key)),
      set: (key, value) => { store.set(lane + key, structuredClone(value)); },
      remove: (key) => { store.delete(lane + key); },
    });
    const read = (dir: string) => async (file: string) => {
      recorded.push(file);
      return reader(dir)(file);
    };
    const make = () => webBackend(read(packDir), undefined, undefined, read(sidecarDir), storage);
    const first = make();
    const privateSentinel = "FICTIONAL_ONLY_PRIVATE_SENTINEL_791";
    const action: LocalAction = { module: "portfolio", action: "import",
      payload: { id: "batch", csv: "ingredient,note\nFICTIONAL SAMPLE 1," + privateSentinel } };
    expect(await first.g3.runLocalAction(action)).toMatchObject({ ok: true, data: [{ status: "known" }] });
    const reopened = make();
    expect(JSON.stringify(await reopened.g3.readModule({ ...query, module: "portfolio" }))).toContain(privateSentinel);
    const studio = { ...query, module: "studio", drugId: "FICTIONAL SAMPLE 1" } as const;
    expect(await first.g3.runLocalAction({ module: "studio", action: "copy",
      payload: { drugId: studio.drugId, id: "base", version: 1, newId: "review" } })).toMatchObject({ ok: true });
    expect(await first.g3.runLocalAction({ module: "studio", action: "calculate",
      payload: { drugId: studio.drugId, inputs: { ...fixture.scenarios[0], id: "review", unitPrice: "105" } } })).toMatchObject({ ok: true });
    expect((await reopened.g3.readModule(studio)).rows).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "base", unitPrice: "100", version: 1 }),
      expect.objectContaining({ id: "review", unitPrice: "105", copiedFrom: { id: "base", version: 1 } }),
    ]));
    const before = await first.g3.readModule(query);
    // The page labels this number as calibrated, as the overview does.
    for (const row of before.rows) expect(row.m3).toBe(row.calibrated);
    expect(await first.g3.runLocalAction({ module: "scout", action: "calculate", payload: {
      drugId: "FICTIONAL SAMPLE 1", target: "2027-01-01", weights: { W: "0.7", T: "0.2", F: "0.1" },
    } })).toMatchObject({ ok: true, data: { tieRule: "ascending_m3_midrank_then_dossier_id" } });
    const after = await reopened.g3.readModule({ ...query, drugId: "FICTIONAL SAMPLE 1" });
    expect(after.rows[0]).toMatchObject({ rank: before.rows.find(({ id }) => id === "FICTIONAL SAMPLE 1")?.rank,
      native: before.rows.find(({ id }) => id === "FICTIONAL SAMPLE 1")?.native });
    expect(JSON.stringify(await reopened.g3.runLocalAction({ module: "portfolio", action: "exportReferral", payload: {} }))).not.toContain(privateSentinel);
    expect(recorded.join(" ")).not.toContain(privateSentinel);
    expect(recorded.some((name) => name.includes("reveal"))).toBe(false);
    await reopened.g3.runLocalAction({ module: "portfolio", action: "remove", payload: { id: "batch" } });
    expect(JSON.stringify([...store.values()])).not.toContain(privateSentinel);
  });
});

describe("shared G3 registration", () => {
  const records = new Map<string, unknown>();
  const storage = (lane: string): LocalRecords => ({
    get: (key) => records.get(lane + key),
    set: (key, value) => { records.set(lane + key, value); },
    remove: (key) => { records.delete(lane + key); },
  });
  const backendAt = (dir: string) => webBackend(reader(dir), reader(resolve("../data-pack/fixtures/historical-replay-v1/default")),
    undefined, reader(sidecarDir), storage);
  const fixtureModule: ModuleQuery = {
    ...query, drugId: "FICTIONAL SAMPLE 1", module: "regulatory", territory: "ALL",
  };
  const named = process.env.MW_FULL_PACK_DIR;
  const namedQuery: ModuleQuery = {
    ...query, module: "fto", drugId: "U:53AXN4NNHX", release: "track-a-20261127", cutoff: "2026-11-27",
  };
  const core = process.env.MW_APP_JSON;

  it("lists the evidence modules without rows and leaves the open page's scope alone", async () => {
    const backend = backendAt(packDir);
    const summary = await backend.summary();
    const view = await backend.g3.readModule(fixtureModule);
    const found = await backend.g3.emptyModules("FICTIONAL SAMPLE 1");
    for (const module of EVIDENCE_MODULES) {
      const { status } = await backendAt(packDir).g3.readModule({ ...fixtureModule, module,
        territory: defaultModuleTerritory(module), release: summary.release_id, cutoff: summary.cutoff });
      expect(found.includes(module), module).toBe(status === "unavailable");
    }
    expect(found).not.toContain("market");
    expect(await backend.g3.emptyModules("U:NO-SUCH-DRUG")).toEqual([...EVIDENCE_MODULES]);
    // The published page index answers without opening evidence, and only for the data it was made from.
    const opened: string[] = [];
    const indexed = (index: object) => webBackend(reader(packDir), reader(resolve("../data-pack/fixtures/historical-replay-v1/default")), undefined,
      async (name) => { opened.push(name); return reader(sidecarDir)(name); }, storage, undefined,
      async () => new TextEncoder().encode(JSON.stringify(index)));
    const index = { pack: summary.manifest_sha256, g3: pins.g3, modules: EVIDENCE_MODULES,
      shown: { "FICTIONAL SAMPLE 1": EVIDENCE_MODULES.map((module) => (module === "fto" ? "1" : "0")).join("") } };
    expect(await indexed(index).g3.emptyModules("FICTIONAL SAMPLE 1")).toEqual(EVIDENCE_MODULES.filter((module) => module !== "fto"));
    expect(opened).toEqual([]);
    for (const other of [{ ...index, pack: "0".repeat(64) }, { ...index, g3: "0".repeat(64) }, { ...index, modules: ["fto"] }, { ...index, shown: {} }])
      expect(await indexed(other).g3.emptyModules("FICTIONAL SAMPLE 1")).toEqual(found);
    const scope = moduleViewScope("historical_fixture", fixtureModule, view);
    expect(await backend.g3.runLocalAction({ module: "regulatory", action: "exportReferral", payload: {
      drugId: fixtureModule.drugId, territory: scope.territory, cutoff: scope.evidenceCutoff, release: scope.release, note: "",
    } })).toMatchObject({ ok: true });
  });

  it("opens the B acceptance dossier across territories and exports only pinned scoped fields", async () => {
    const backend = backendAt(packDir);
    const view = await backend.g3.readModule(fixtureModule);
    expect(view.status).toBe("partial");
    expect(view.rows.map(({ country }) => country).sort()).toEqual(["ASEAN", "SG", "TH", "US"]);
    for (const module of ["market", "competitor", "regulatory"] as const) expect(defaultModuleTerritory(module)).toBe("ALL");
    expect(defaultModuleTerritory("patent")).toBe("TH");
    const scope = moduleViewScope("historical_fixture", fixtureModule, view);
    expect(scope).toEqual({ territory: "ALL", evidenceCutoff: view.edition.asOf, release: view.edition.id });
    const payload = { drugId: fixtureModule.drugId, territory: scope.territory,
      cutoff: scope.evidenceCutoff, release: scope.release, note: "MW_PRIVATE_REFERRAL_SENTINEL_9982" };
    const packet = await backend.g3.runLocalAction({ module: "regulatory", action: "exportReferral", payload });
    expect(packet).toMatchObject({ ok: true, data: { cutoff: payload.cutoff,
      disclaimer: "Decision support only. Qualified counsel determines freedom to operate." } });
    expect(JSON.stringify(packet)).not.toContain("MW_PRIVATE_REFERRAL_SENTINEL_9982");
    const stale = await backend.g3.runLocalAction({ module: "regulatory", action: "exportReferral",
      payload: { ...payload, release: "retired-edition" } });
    expect(stale).toMatchObject({ ok: false, errors: [{ code: "out_of_scope" }] });
    await expect(backend.g3.readModule({ ...fixtureModule, module: "scout" })).rejects.toThrow(/scope/);
    const prior = await backend.g3.readModule({ ...fixtureModule, evidenceCutoff: "2025-12-30" });
    expect(prior.status).toBe("unavailable");
    expect(moduleViewScope("historical_fixture", fixtureModule, prior)).toEqual({ territory: "ALL" });
    if (core) {
      const json = execFileSync(core, [packDir, resolve("pins.json"), "g3-read", JSON.stringify(fixtureModule)], { encoding: "utf-8" });
      expect(view).toEqual(JSON.parse(json));
    }
  });

  it.skipIf(!named)("reads the 17 Patent replay leads across six cases without a drug ID", async () => {
    const backend = backendAt(named!);
    const crossCase: ModuleQuery = { ...namedQuery, module: "patent", drugId: undefined };
    const view = await backend.g3.readModule(crossCase);
    const leads = view.rows.filter((row) => row.kind === "usGrant");
    const lookups = view.rows.filter((row) => row.kind === "thaiLookup");
    expect(leads).toHaveLength(17);
    expect(new Set(leads.map(({ drugId }) => drugId)).size).toBe(6);
    expect(lookups).toHaveLength(6);
    const prior = await backend.g3.readModule({ ...crossCase, evidenceCutoff: "2014-01-01" });
    expect(prior).toMatchObject({ status: "unavailable", rows: [], sources: [] });
    if (core) {
      const json = execFileSync(core, [named!, resolve("pins.json"), "g3-read", JSON.stringify(crossCase)],
        { encoding: "utf-8", maxBuffer: 8 * 1024 * 1024 });
      expect(view).toEqual(JSON.parse(json));
    }
  });

  it.skipIf(!named)("opens the current C fixture, reproduces an earlier edition and keeps later evidence out of replay", async () => {
    const backend = backendAt(named!);
    const latest = await backend.g3.readModule(namedQuery);
    expect(latest.status).toBe("available");
    expect(latest.rows.length).toBeGreaterThan(0);
    const earlier = await backend.g3.readModule({ ...namedQuery, evidenceCutoff: "2026-11-27" });
    expect(earlier.status).toBe("unavailable");
    expect(await backend.replayCase("U:U188XYD42P")).not.toHaveProperty("rows");
    if (core) {
      const json = execFileSync(core, [named!, resolve("pins.json"), "g3-read", JSON.stringify(namedQuery)], { encoding: "utf-8" });
      expect(latest).toEqual(JSON.parse(json));
    }
  });
});
