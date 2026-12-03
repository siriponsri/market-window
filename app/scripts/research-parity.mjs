// Usage: node scripts/research-parity.mjs <mw-app-json executable> <staged dir>
import { deepStrictEqual, equal } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { MissingResearchPack, readResearch } from "../src/lib/research/reader.ts";
import { app, fixture, fixtureBase, installedPins, productionDir, reader, releaseQuery } from "../tests/research/fixtures.ts";

const [binary, stage] = process.argv.slice(2);
if (!binary || !stage) throw new Error("Pass mw-app-json and the isolated staging root");
const stagedWeb = join(resolve(stage), "web", "research", installedPins.research);
const stagedDesktop = join(resolve(stage), "desktop", "research", installedPins.research);
const appPins = join(app, "pins.json");
for (const name of ["manifest.json", "fields.json", "sources.json", "receipts.json", "NOTICE"]) {
  const original = readFileSync(join(productionDir, name));
  deepStrictEqual(readFileSync(join(stagedWeb, name)), original);
  deepStrictEqual(readFileSync(join(stagedDesktop, name)), original);
}
let cases = 0;
async function compare(query, webReader, pin, nativeDir, pinFile, expectedState) {
  const expected = await readResearch(webReader, pin, query, installedPins.packs["replay-v1"]);
  equal(expected.state, expectedState);
  const native = spawnSync(resolve(binary), [fixtureBase, pinFile, "research-read", JSON.stringify(query), nativeDir],
    { encoding: "utf8", maxBuffer: 12 * 1024 * 1024 });
  if (native.error) throw native.error;
  if (native.status !== 0) throw new Error("Native parity command failed with exit " + native.status);
  deepStrictEqual(JSON.parse(native.stdout), expected);
  cases++;
}

const scratch = mkdtempSync(join(tmpdir(), "mw-research-parity-"));
try {
  for (const binding of [
    null, releaseQuery.binding, { ...releaseQuery.binding, specSha256: "7".repeat(64) },
    { ...releaseQuery.binding, packetSha256: "7".repeat(64) },
  ]) {
    await compare({ ...releaseQuery, binding }, reader(stagedWeb), installedPins.research, stagedDesktop, appPins, "partial");
  }
  await compare({ ...releaseQuery, asOf: "2026-12-02" }, reader(stagedWeb), installedPins.research, stagedDesktop, appPins, "unavailable");
  await compare({ ...releaseQuery, baseDigest: "f".repeat(64) }, reader(stagedWeb), installedPins.research, stagedDesktop, appPins, "incompatible");
  await compare(releaseQuery, async () => { throw new MissingResearchPack(); },
    installedPins.research, join(scratch, "absent"), appPins, "unavailable");

  const variants = [
    ["current", () => {}],
    ["general", (seed) => { seed.query.binding = null; }],
    ["stale-case", (seed) => { seed.query.binding.caseId = "FIXTURE-other"; }],
    ["stale-spec", (seed) => { seed.query.binding.specSha256 = "f".repeat(64); }],
    ["stale-packet", (seed) => { seed.query.binding.packetSha256 = "f".repeat(64); }],
    ["later", (seed) => { seed.query.asOf = "2026-12-04"; }],
    ["header-lost", (seed) => { seed.document.fields.find((row) => row.id === "fixture.case_forecast").source.locator = ""; }],
    ["bad-manifest", () => {}, "manifest.json"],
    ["bad-source-member", () => {}, "sources.json"],
    ["bad-receipt-member", () => {}, "receipts.json"],
  ];
  for (const [name, change, tamper] of variants) {
    const { files, pin, query, read } = fixture(change);
    if (tamper) files.set(tamper, Buffer.concat([files.get(tamper), Buffer.from(" ")]));
    const dir = join(scratch, name);
    mkdirSync(dir);
    for (const [member, bytes] of files) writeFileSync(join(dir, member), bytes);
    const pins = join(scratch, name + "-pins.json");
    writeFileSync(pins, JSON.stringify({ ...installedPins, research: pin }));
    await compare(query, read, pin, dir, pins, tamper ? "incompatible" : "partial");
  }
} finally {
  if (dirname(resolve(scratch)) === resolve(tmpdir()) && basename(scratch).startsWith("mw-research-parity-")) {
    rmSync(scratch, { recursive: true });
  }
}
console.log(`PASS ${cases} Web/Rust research projections; each of five sealed members identical in Web and desktop staging.`);
