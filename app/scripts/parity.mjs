// Parity: the web reader (src/lib) and the Rust command layer (crates/mw-app-core) must return the
// same JSON for the same pack. Usage:
//   node scripts/parity.mjs [pack-dir | fixture] [path-to-mw-app-json]
// Build the binary first: cargo build -p mw-app-core (see README). Node 22.18 or newer strips types.
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deepStrictEqual } from "node:assert";
import { openPack, openReplayPack, revealReplay } from "../src/lib/packReader.ts";
import { baseEdition, frozenBase, openSidecar } from "../src/lib/g3/a/registry.ts";
import { calculateStudio, preference } from "../src/lib/g3/a/calculate.ts";
import { summarize } from "../src/lib/view.ts";
import { buildNamedDossier, buildReplayCase, buildReplayReveal, listReplayCases, searchNamedDrugs } from "../src/lib/commandViews.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [source = "fixture", binArg] = process.argv.slice(2);
const dir = source === "fixture" ? join(root, "../data-pack/fixtures/replay-v1/default") : resolve(source);
const pinsPath = join(root, "pins.json");
const trusted = JSON.parse(readFileSync(pinsPath, "utf8"));
const pins = Object.values(trusted.packs);
const bin =
  binArg ??
  process.env.MW_APP_JSON ??
  join(root, "../../_scratch/mw-g2-be/cargo-target/debug", process.platform === "win32" ? "mw-app-json.exe" : "mw-app-json");
if (!existsSync(bin)) throw new Error(`mw-app-json not found at ${bin}. Build it with cargo build -p mw-app-core.`);

const rustAt = (path, ...args) => JSON.parse(execFileSync(bin, [path, pinsPath, ...args], { encoding: "utf8", maxBuffer: 1 << 26 }));
const rust = (...args) => rustAt(dir, ...args);
const readAt = (path) => async (name) => new Uint8Array(readFileSync(join(path, name)));

const pack = await openPack(readAt(dir), pins);

// Five sample drugs: head of the 24 month queue, the last slot, the first outside, a middle row and the last row.
const ids = pack.identities.map((i) => i.drug_id);
const queue = pack.queues[1].slots;
const byRank = [...ids].sort((a, b) => pack.m3Ranks[1].get(a) - pack.m3Ranks[1].get(b) || (a < b ? -1 : 1));
const picks = [
  queue[0].drug_id,
  queue[queue.length - 1].drug_id,
  byRank[Math.min(queue.length, byRank.length - 1)],
  byRank[Math.floor(byRank.length / 2)],
  byRank[byRank.length - 1],
];
const samples = [...new Set(picks)];
for (const id of ids) {
  if (samples.length >= 5) break;
  if (!samples.includes(id)) samples.push(id);
}

const first = pack.identities[0];
const query = pack.names ? "semaglutide" : first.normalized_names[0]?.slice(0, 5).toLowerCase() ?? "a";
const replayRoot = join(root, "../data-pack/fixtures/historical-replay-v1");
const replay = await openReplayPack(readAt(join(replayRoot, "default")), [trusted.packs["historical-replay-v1"]]);
const readReveal = readAt(join(replayRoot, "reveals"));
const cases = [
  ["summary", () => [rust("summary"), summarize(pack)]],
  ["search '' (queue head)", () => [rust("search", ""), searchNamedDrugs(pack, "")]],
  [`search '${query}'`, () => [rust("search", query), searchNamedDrugs(pack, query)]],
  ...(pack.names ? [["search 'Ozempic'", () => [rust("search", "Ozempic"), searchNamedDrugs(pack, "Ozempic")]]] : []),
  ["search '  spaced   query  '", () => [rust("search", "  air   polymer "), searchNamedDrugs(pack, "  air   polymer ")]],
  ["search no match", () => [rust("search", "zzzzzz"), searchNamedDrugs(pack, "zzzzzz")]],
  ...(pack.identities.find((i) => i.active_moiety_unii.length)
    ? [(() => {
        const unii = pack.identities.find((i) => i.active_moiety_unii.length).active_moiety_unii[0];
        return [`search UNII ${unii}`, () => [rust("search", unii.toLowerCase()), searchNamedDrugs(pack, unii.toLowerCase())]];
      })()]
    : []),
  ...samples.map((id) => [`dossier ${id}`, () => [rust("dossier", id), buildNamedDossier(pack, id)]]),
  ["dossier unknown drug", () => [rust("dossier", "NO SUCH DRUG"), buildNamedDossier(pack, "NO SUCH DRUG")]],
  ["replay list", () => [rustAt(replayRoot, "replay-list"), listReplayCases(replay)]],
  ...replay.cases.flatMap(({ drug_id: id }) => [
    [`replay default ${id}`, () => [rustAt(replayRoot, "replay-case", id), buildReplayCase(replay, id)]],
    [`explicit reveal ${id}`, async () => [rustAt(replayRoot, "reveal", id),
      buildReplayReveal(replay, await revealReplay(replay, readReveal, trusted.reveals[id], id, replay.metadata.horizons[0].months))]],
  ]),
];

const g3Root = resolve(process.env.MW_G3_DIR ?? join(root, "../data-pack/g3"));
const g3Query = { module: "scout", territory: "TH", release: pack.metadata.release_id, cutoff: pack.metadata.cutoff, horizon: 24 };
for (const horizon of [12, 24]) {
  const query = { ...g3Query, horizon };
  cases.push(["G3 complete frozen roster " + horizon, () => [rust("g3-base", JSON.stringify(query)), frozenBase(pack, query)]]);
}
cases.push(["G3 verified lane A", async () => [
  rust("g3-sidecar", JSON.stringify(g3Query)),
  await openSidecar(readAt(g3Root), trusted.g3, "a", baseEdition(pack), g3Query.cutoff),
]]);
const studio = JSON.parse(readFileSync(join(g3Root, "a/studio.json"), "utf-8"));
const [base] = studio.scenarios;
for (const input of [...studio.scenarios,
  { ...base, id: "missing-units", unitsPerMonth: null },
  { ...base, id: "zero-investment", investment: "0" },
  { ...base, id: "unreachable", unitPrice: "60" },
  { ...base, id: "mixed-currency", currencies: { fixedCost: "USD" } },
  { ...base, id: "dated-conversion", currencies: { fixedCost: "USD" },
    conversion: { from: "USD", rate: "0.333333", date: "2027-01-01", appliesTo: ["fixedCost"] } },
]) cases.push(["G3 Studio " + input.id, () => [rust("g3-calculate", "studio", JSON.stringify(input)), calculateStudio(input)]]);
const scout = JSON.parse(readFileSync(join(g3Root, "a/scout.json"), "utf-8"));
for (const row of [...scout.examples, { id: "singleton", W: null, T: 1, F: 0 }]) {
  const input = { midrank: row.W === null ? null : { numerator: row.W * 10, denominator: 10 },
    weights: scout.weights, T: row.T, F: row.F, rowId: row.id };
  cases.push(["G3 Scout " + row.id, () => [rust("g3-calculate", "preference", JSON.stringify(input)),
    preference(input.midrank, input.weights, input.T, input.F, input.rowId)]]);
}

let failed = 0;
console.log(`Pack ${pack.metadata.release_id} ${pack.metadata.release_version}, manifest ${pack.manifestSha256}`);
for (const [name, run] of cases) {
  const [fromRust, fromWeb] = await run();
  const web = JSON.parse(JSON.stringify(fromWeb)); // drop undefined, normalise like JSON on the wire
  try {
    deepStrictEqual(web, fromRust);
    console.log(`PASS ${name} (${JSON.stringify(web).length} bytes)`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}\n${String(error.message).slice(0, 600)}`);
  }
}
console.log(`${cases.length - failed} of ${cases.length} identical, 5 sample drugs: ${samples.join(" | ")}`);
process.exit(failed ? 1 : 0);
