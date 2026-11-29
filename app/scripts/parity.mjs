// Parity: the web reader (src/lib) and the Rust command layer (crates/mw-app-core) must return the
// same JSON for the same pack. Usage:
//   node scripts/parity.mjs [pack-dir | fixture] [path-to-mw-app-json]
// Build the binary first: cargo build -p mw-app-core (see README). Node 22.18 or newer strips types.
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deepStrictEqual } from "node:assert";
import { openPack } from "../src/lib/packReader.ts";
import { buildDossier, searchDrugs, summarize } from "../src/lib/view.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [source = "fixture", binArg] = process.argv.slice(2);
const dir = source === "fixture" ? join(root, "../data-pack/fixtures/replay-v1/default") : resolve(source);
const pinsPath = join(root, "pins.json");
const pins = Object.values(JSON.parse(readFileSync(pinsPath, "utf8")).packs);
const bin =
  binArg ??
  process.env.MW_APP_JSON ??
  join(root, "../../_scratch/mw-g2-ui/cargo-target/debug", process.platform === "win32" ? "mw-app-json.exe" : "mw-app-json");
if (!existsSync(bin)) throw new Error(`mw-app-json not found at ${bin}. Build it with cargo build -p mw-app-core.`);

const rust = (...args) => JSON.parse(execFileSync(bin, [dir, pinsPath, ...args], { encoding: "utf8", maxBuffer: 1 << 26 }));

const pack = await openPack(async (name) => new Uint8Array(readFileSync(join(dir, name))), pins);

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
const cases = [
  ["summary", () => [rust("summary"), summarize(pack)]],
  ["search '' (queue head)", () => [rust("search", ""), searchDrugs(pack, "")]],
  [`search '${first.normalized_names[0]?.slice(0, 5).toLowerCase()}'`, () => [rust("search", first.normalized_names[0]?.slice(0, 5).toLowerCase() ?? "a"), searchDrugs(pack, first.normalized_names[0]?.slice(0, 5).toLowerCase() ?? "a")]],
  ["search '  spaced   query  '", () => [rust("search", "  air   polymer "), searchDrugs(pack, "  air   polymer ")]],
  ["search no match", () => [rust("search", "zzzzzz"), searchDrugs(pack, "zzzzzz")]],
  ...(pack.identities.find((i) => i.active_moiety_unii.length)
    ? [(() => {
        const unii = pack.identities.find((i) => i.active_moiety_unii.length).active_moiety_unii[0];
        return [`search UNII ${unii}`, () => [rust("search", unii.toLowerCase()), searchDrugs(pack, unii.toLowerCase())]];
      })()]
    : []),
  ...samples.map((id) => [`dossier ${id}`, () => [rust("dossier", id), buildDossier(pack, id)]]),
  ["dossier unknown drug", () => [rust("dossier", "NO SUCH DRUG"), buildDossier(pack, "NO SUCH DRUG")]],
];

let failed = 0;
console.log(`Pack ${pack.metadata.release_id} ${pack.metadata.release_version}, manifest ${pack.manifestSha256}`);
for (const [name, run] of cases) {
  const [fromRust, fromWeb] = run();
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
