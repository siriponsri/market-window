// Write g3-pages.json: which evidence pages have no data, for every drug of a staged pack.
// The app reads this small file instead of opening every evidence file when a dossier opens.
// Usage: node scripts/index-pages.mjs [staged web folder]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = resolve(process.argv[2] ?? join(root, "public"));
const pins = JSON.parse(readFileSync(join(root, "pins.json"), "utf8"));
const reader = (folder) => async (name) => new Uint8Array(readFileSync(join(target, folder, name)));
const vite = await createServer({ root, logLevel: "error", appType: "custom", server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const { webBackend } = await vite.ssrLoadModule("/src/lib/backend.ts");
  const { EVIDENCE_MODULES, PAGE_INDEX } = await vite.ssrLoadModule("/src/lib/g3/index.ts");
  const nothing = { get: () => null, set() {}, remove() {} };
  const refuse = async (name) => { throw new Error("No page index while building it: " + name); };
  const backend = webBackend(reader("pack"), reader("replay/default"), undefined, reader("g3/" + pins.g3), () => nothing, undefined, refuse);
  const pack = (await backend.summary()).manifest_sha256;
  const ids = JSON.parse(readFileSync(join(target, "pack/identities.json"), "utf8")).map((row) => row.drug_id);
  const shown = {};
  for (const id of ids) {
    const empty = await backend.g3.emptyModules(id);
    shown[id] = EVIDENCE_MODULES.map((module) => (empty.includes(module) ? "0" : "1")).join("");
  }
  writeFileSync(join(target, PAGE_INDEX), JSON.stringify({ pack, g3: pins.g3, modules: EVIDENCE_MODULES, shown }) + "\n");
  console.log(`Indexed the evidence pages of ${ids.length} drugs`);
} finally {
  await vite.close();
}
