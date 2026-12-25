import { deepStrictEqual } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { adapter } from "../../../src/lib/g3/c/index.ts";
import { baseEdition, openSidecar } from "../../../src/lib/g3/a/registry.ts";
import { openPack } from "../../../src/lib/packReader.ts";

const [binaryPath, scratchPath, fullPack] = process.argv.slice(2);
if (!binaryPath || !scratchPath || !fullPack) throw new Error("Usage: node tests/g3/c/parity.mjs CORE_BINARY SCRATCH_DIR TRACK_A_PACK");

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const packDir = resolve(fullPack);
const laneDir = join(root, "data-pack/g3/c");
const scratch = resolve(scratchPath);
const g3Dir = join(scratch, "g3");
const pinsPath = join(scratch, "pins.json");
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const readAt = dir => async (name, max) => {
  const input = readFileSync(join(dir, name));
  if (input.length > max) throw new Error("Fixture exceeds its read allowance");
  return input;
};

mkdirSync(join(g3Dir, "c"), { recursive: true });
const descriptor = readFileSync(join(laneDir, "manifest.json"));
for (const name of ["manifest.json", ...Object.keys(JSON.parse(descriptor).members)]) {
  copyFileSync(join(laneDir, name), join(g3Dir, "c", name));
}
const rootManifest = JSON.stringify({
  version: "mw-g3/1.0.0", lanes: { c: { sha256: digest(descriptor), size_bytes: descriptor.length } },
});
writeFileSync(join(g3Dir, "manifest.json"), rootManifest);
const pins = JSON.parse(readFileSync(join(root, "app/pins.json"), "utf-8"));
pins.g3 = digest(rootManifest);
writeFileSync(pinsPath, JSON.stringify(pins));

const pack = await openPack(readAt(packDir), Object.values(pins.packs));
const installed = baseEdition(pack);
const base = {
  drugId: "U:U188XYD42P", territory: "TH", release: pack.metadata.release_id,
  cutoff: pack.metadata.cutoff, horizon: 24, evidenceCutoff: "2026-11-30",
};
for (const patch of [
  { module: "scientific" },
  { module: "scientific", evidenceCutoff: "2026-11-29" },
  { module: "patent", drugId: undefined },
  { module: "patent", territory: "US" },
  { module: "fto" },
  { module: "fto", evidenceCutoff: "2026-11-29" },
  ...["U:C4XNY919FW", "U:1326R5J1IA", "U:7M19191IKG"].flatMap(drugId => ["TH", "US"].map(territory =>
    ({ module: "patent", drugId, territory, evidenceCutoff: "2026-12-23" }))),
  { module: "patent", drugId: "U:C4XNY919FW", territory: "US", evidenceCutoff: "2026-12-22" },
  // Studies and mechanisms, studies only, a molecule without a mechanism, and the day before the capture.
  ...["U:53AXN4NNHX", "U:53AH36668S", "LESINURAD", "U:07HQ1TJ4JE", "U:2PU6O23V1G"].map(drugId =>
    ({ module: "scientific", drugId, evidenceCutoff: "2026-12-24" })),
  { module: "scientific", evidenceCutoff: "2026-12-24" },
  { module: "scientific", drugId: "U:53AXN4NNHX", evidenceCutoff: "2026-12-23" },
]) {
  const query = { ...base, ...patch };
  const context = await openSidecar(readAt(g3Dir), pins.g3, "c", installed, query.evidenceCutoff);
  if (!context) throw new Error("Expected the pinned lane C context");
  const web = await adapter.readModule({ ...query, cutoff: query.evidenceCutoff }, context);
  const native = JSON.parse(execFileSync(resolve(binaryPath),
    [packDir, pinsPath, "g3-read", JSON.stringify(query)],
    { encoding: "utf-8", maxBuffer: 8 * 1024 * 1024, env: { ...process.env, MW_G3_DIR: g3Dir } }));
  deepStrictEqual(web, native);
  console.log(`PASS ${query.module} ${query.territory} ${query.evidenceCutoff} ${web.rows?.length ?? 0} rows`);
}

const actionQuery = { ...base, module: "fto", drugId: "U:53AXN4NNHX", cutoff: "2026-12-24", evidenceCutoff: "2026-12-24" };
const context = await openSidecar(readAt(g3Dir), pins.g3, "c", installed, actionQuery.cutoff);
if (!context) throw new Error("Expected the pinned lane C action context");
const records = Object.assign(new Map(), { remove: key => records.delete(key) });
const initial = await adapter.readModule(actionQuery, context, records);
const row = initial.rows.find(item => item.reviewStatus === "unreviewed");
if (!row) throw new Error("Expected a reviewable row");
const actor = { at: "2026-12-25T08:12:30.123Z", reviewer: " Private reviewer ", role: "Counsel" };
const steps = [];
let reviewKey;
for (const [name, fields, rejected, older] of [
  ["assign", { at: undefined, reviewer: undefined }],
  ["verify", { at: "2026-02-30T08:12:30Z" }, "invalid_time"],
  ["verify", { reviewer: " " }, "invalid_reviewer"],
  ["verify"],
  ["lock"],
  ["signoff", { question: "" }, "invalid_signoff"],
  ["signoff", { question: "Private question", recipient: "Private recipient", gaps: "Private gaps" }],
  ["signoff", { question: "Second window", recipient: "Private recipient", gaps: "Private gaps" }, "signoff_changed"],
  ["signoff", { question: "Private question 😀", recipient: "ก".repeat(500), gaps: "Private gaps", replaces: actor.at }],
  ["flag", { reason: "Private reason" }],
  ["exportReferral"],
  ["unflag"],
  ["remove"],
  ["signoff", { question: "Private question", recipient: "Private recipient", gaps: "Private gaps" }, undefined, true],
]) {
  let seed;
  if (older) {
    // A record from a release that kept no names and no clock times.
    const done = { by: "Counsel", at: "2026-12-20" };
    seed = { [reviewKey]: [{ revision: row.revision, owner: done.by, verifiedBy: done.by, verifiedAt: done.at, lockedBy: done.by, lockedAt: done.at }] };
    for (const [key, value] of Object.entries(seed)) records.set(key, structuredClone(value));
  }
  const action = { module: "fto", action: name, payload: { ...actor, rowId: row.id, revision: row.revision, ...fields } };
  const result = await adapter.runLocalAction(action, context, records);
  deepStrictEqual(result.ok ? undefined : result.errors[0].code, rejected);
  if (name === "exportReferral") deepStrictEqual(/Private (reviewer|reason|question|recipient|gaps)/.test(JSON.stringify(result)), false);
  reviewKey ??= [...records.keys()][0];
  steps.push({ seed, action, result, view: await adapter.readModule(actionQuery, context, records),
    records: structuredClone(Object.fromEntries(records)) });
}
const transcript = join(scratch, "review-actions.json");
writeFileSync(transcript, JSON.stringify({ ...context, query: actionQuery, steps }));
execFileSync("cargo", ["test", "--offline", "--release", "g3::c::tests::review_action_parity", "--", "--exact"], {
  cwd: join(root, "app/crates/mw-app-core"),
  env: { ...process.env, MW_G3C_PARITY_CASES: transcript }, stdio: "inherit",
});
for (const step of steps) console.log(`PASS review ${step.action.action} ${step.result.errors?.[0]?.code ?? "accepted"}`);
