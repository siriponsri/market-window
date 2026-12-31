import { deepStrictEqual } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { adapter } from "../../../src/lib/g3/b/index.ts";
import { baseEdition, openSidecar } from "../../../src/lib/g3/a/registry.ts";
import { openPack } from "../../../src/lib/packReader.ts";

const [binaryPath, scratchPath, fullPack] = process.argv.slice(2);
if (!binaryPath || !scratchPath) throw new Error("Usage: node tests/g3/b/parity.mjs CORE_BINARY SCRATCH_DIR [REAL_PACK_DIR]");

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const packDir = join(root, "data-pack/fixtures/replay-v1/default");
const laneDir = join(root, "data-pack/g3/b");
const scratch = resolve(scratchPath);
const g3Dir = join(scratch, "g3");
const pinsPath = join(scratch, "pins.json");
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const readAt = dir => async (name, max) => {
  const input = readFileSync(join(dir, name));
  if (input.length > max) throw new Error("Fixture exceeds its read allowance");
  return input;
};

mkdirSync(join(g3Dir, "b"), { recursive: true });
const descriptor = readFileSync(join(laneDir, "manifest.json"));
for (const name of ["manifest.json", ...Object.keys(JSON.parse(descriptor).members)]) {
  copyFileSync(join(laneDir, name), join(g3Dir, "b", name));
}
const rootManifest = JSON.stringify({
  version: "mw-g3/1.0.0", lanes: { b: { sha256: digest(descriptor), size_bytes: descriptor.length } },
});
writeFileSync(join(g3Dir, "manifest.json"), rootManifest);
const pins = JSON.parse(readFileSync(join(root, "app/pins.json"), "utf-8"));
pins.g3 = digest(rootManifest);
writeFileSync(pinsPath, JSON.stringify(pins));

async function compare(packDir, drugId, evidenceCutoff, patches) {
  const pack = await openPack(readAt(packDir), Object.values(pins.packs));
  const installed = baseEdition(pack);
  const base = {
    drugId, territory: "ALL", release: pack.metadata.release_id,
    cutoff: pack.metadata.cutoff, horizon: 24, evidenceCutoff,
  };
  for (const patch of patches) {
    const query = { ...base, ...patch };
    const context = await openSidecar(readAt(g3Dir), pins.g3, "b", installed, query.evidenceCutoff);
    const web = await adapter.readModule({ ...query, cutoff: query.evidenceCutoff }, context);
    const native = JSON.parse(execFileSync(resolve(binaryPath),
      [packDir, pinsPath, "g3-read", JSON.stringify(query)],
      { encoding: "utf-8", maxBuffer: 1 << 26, env: { ...process.env, MW_G3_DIR: g3Dir } }));
    deepStrictEqual(web, native);
    console.log(`PASS ${query.drugId} ${query.module} ${query.territory} ${query.evidenceCutoff} ${web.rows.length} rows`);
  }
}

await compare(packDir, "FICTIONAL SAMPLE 1", "2026-11-30", [
  { module: "market" },
  { module: "market", evidenceCutoff: "2026-06-29" },
  { module: "competitor" },
  { module: "competitor", territory: "US" },
  { module: "regulatory" },
  { module: "regulatory", territory: "SG" },
]);
if (fullPack) {
  // The drug with the most US products, with the day before the capture, and one with a few rows from each country.
  await compare(fullPack, "U:OYN3CCI6QE", "2026-12-23", [
    { module: "competitor" }, { module: "competitor", territory: "US" }, { module: "competitor", evidenceCutoff: "2026-12-22" },
  ]);
  await compare(fullPack, "U:08W5N2C97Q", "2026-12-23", [{ module: "competitor" }]);
  // Thai prices and the Thai medicines list, with the day before their capture.
  await compare(fullPack, "U:18D0SL7309", "2026-12-24", [
    { module: "market" }, { module: "market", territory: "US" }, { module: "market", evidenceCutoff: "2026-12-23" },
    { module: "regulatory" }, { module: "regulatory", evidenceCutoff: "2026-12-23" },
  ]);
  // National Medicaid totals beside Thai prices, with the day before their capture.
  await compare(fullPack, "U:53AXN4NNHX", "2026-12-24", [
    { module: "market" }, { module: "market", territory: "US" }, { module: "market", evidenceCutoff: "2026-12-23" },
  ]);
  // Community dispensing in England and first FDA approvals, with the day before their capture.
  await compare(fullPack, "U:53AXN4NNHX", "2026-12-25", [
    { module: "market" }, { module: "market", territory: "GB" }, { module: "market", territory: "GB", evidenceCutoff: "2026-12-24" },
    { module: "regulatory" }, { module: "regulatory", territory: "US" }, { module: "regulatory", evidenceCutoff: "2026-12-24" },
  ]);
}
