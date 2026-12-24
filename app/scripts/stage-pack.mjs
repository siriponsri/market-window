// Stage a verified pack for the web build (public/pack) and the desktop bundle (src-tauri/resources/pack).
// Usage: node scripts/stage-pack.mjs <pack-dir | fixture> [web|desktop|both]
// The manifest must hash to a value in pins.json. Nothing is staged otherwise.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { stageResearch } from "./stage-research.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [source = "fixture", where = "both"] = process.argv.slice(2);
const dir = source === "fixture" ? join(root, "../data-pack/fixtures/replay-v1/default") : resolve(source);
const trusted = JSON.parse(readFileSync(join(root, "pins.json"), "utf8"));
const pins = Object.values(trusted.packs);
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

const manifestBytes = readFileSync(join(dir, "manifest.json"));
if (!pins.includes(sha(manifestBytes))) {
  console.error(`Refused: manifest SHA-256 ${sha(manifestBytes)} is not in pins.json`);
  process.exit(1);
}
const manifest = JSON.parse(manifestBytes);
const names = Object.keys(manifest.files);
for (const name of names) {
  const bytes = readFileSync(join(dir, name));
  const pin = manifest.files[name];
  if (bytes.length !== pin.size_bytes || sha(bytes) !== pin.sha256) {
    console.error(`Refused: ${name} does not match the manifest`);
    process.exit(1);
  }
}
const extra = readdirSync(dir).filter((n) => n !== "manifest.json" && !names.includes(n));
if (extra.length) {
  console.error(`Refused: unexpected entries ${extra.join(", ")}`);
  process.exit(1);
}

const replay = join(root, "../data-pack/fixtures/historical-replay-v1");
const replayDir = join(replay, "default");
const replayManifest = readFileSync(join(replayDir, "manifest.json"));
if (sha(replayManifest) !== trusted.packs["historical-replay-v1"]) throw new Error("Invalid replay manifest");
const defaultFiles = Object.entries(JSON.parse(replayManifest).files);
for (const [name, pin] of defaultFiles) {
  const bytes = readFileSync(join(replayDir, name));
  if (bytes.length !== pin.size_bytes || sha(bytes) !== pin.sha256) throw new Error(`Invalid replay member ${name}`);
}
const revealFiles = Object.entries(trusted.reveals).map(([id, pin]) => {
  const name = `${id.slice(2)}.json`;
  if (sha(readFileSync(join(replay, "reveals", name))) !== pin) throw new Error(`Invalid explicit reveal ${name}`);
  return name;
});

const g3Root = join(root, "../data-pack/g3");
const g3Manifest = readFileSync(join(g3Root, "manifest.json"));
const g3 = JSON.parse(g3Manifest);
if (sha(g3Manifest) !== trusted.g3 || g3.version !== "mw-g3/1.0.0") {
  throw new Error("Invalid G3 registrar");
}
const g3Files = ["manifest.json"];
for (const [lane, pin] of Object.entries(g3.lanes)) {
  if (!["a", "b", "c"].includes(lane)) throw new Error("Unknown G3 lane");
  const name = lane + "/manifest.json";
  const bytes = readFileSync(join(g3Root, name));
  if (bytes.length !== pin.size_bytes || sha(bytes) !== pin.sha256) throw new Error("Invalid G3 lane manifest");
  const descriptor = JSON.parse(bytes);
  if (descriptor.version !== g3.version || descriptor.lane !== lane ||
      descriptor.rights?.redistribution !== true || descriptor.rights?.commercialUse !== true) {
    throw new Error("Unadmitted G3 sidecar");
  }
  g3Files.push(name);
  for (const [file, pin] of Object.entries(descriptor.members)) {
    if (!/^[a-z0-9][a-z0-9-]*\.json$/u.test(file) || file === "manifest.json") throw new Error("Invalid G3 member");
    const name = lane + "/" + file;
    const bytes = readFileSync(join(g3Root, name));
    if (bytes.length !== pin.size_bytes || sha(bytes) !== pin.sha256) throw new Error("Invalid G3 member: " + name);
    g3Files.push(name);
  }
}

if (!["web", "desktop", "both"].includes(where)) throw new Error(`Unknown staging target ${where}`);
const staged = process.env.MW_STAGE_DIR && resolve(process.env.MW_STAGE_DIR);
const scratch = staged || join(root, "node_modules");
const targets = [];
if (where === "web" || where === "both") targets.push(staged ? join(staged, "web") : join(root, "public"));
if (where === "desktop" || where === "both") targets.push(staged ? join(staged, "desktop") : join(root, "src-tauri/resources"));

function stage(target, source, files) {
  if (existsSync(target)) rmSync(target, { recursive: true });
  mkdirSync(target, { recursive: true });
  for (const name of files) cpSync(join(source, name), join(target, name));
  return files.reduce((size, name) => size + statSync(join(target, name)).size, 0);
}

function stageSidecars(target) {
  const editions = join(target, "g3");
  const active = join(editions, trusted.g3);
  mkdirSync(editions, { recursive: true });
  if (existsSync(active)) {
    for (const name of g3Files) {
      if (!readFileSync(join(active, name)).equals(readFileSync(join(g3Root, name)))) {
        throw new Error("Existing staged G3 edition differs from its pin: " + name);
      }
    }
    return;
  }
  // A running dev server watches public/, and Windows refuses to rename a watched folder.
  const next = mkdtempSync(join(scratch, ".g3-staging-"));
  try {
    for (const name of g3Files) {
      mkdirSync(dirname(join(next, name)), { recursive: true });
      cpSync(join(g3Root, name), join(next, name));
    }
    renameSync(next, active);
  } finally {
    if (existsSync(next) && dirname(next) === resolve(scratch)) rmSync(next, { recursive: true });
  }
}

for (const target of targets) {
  stageSidecars(target);
  stageResearch(target);
  const packSize = stage(join(target, "pack"), dir, ["manifest.json", ...names]);
  const replaySize = stage(join(target, "replay/default"), replayDir, ["manifest.json", ...defaultFiles.map(([name]) => name)]);
  const revealSize = stage(join(target, "replay/reveals"), join(replay, "reveals"), revealFiles);
  if (target !== join(staged || root, staged ? "desktop" : "src-tauri/resources")) {
    execFileSync(process.execPath, [join(root, "scripts/index-pages.mjs"), target], { stdio: "inherit" });
  }
  if (staged && target === join(staged, "web")) cpSync(join(root, "public/_headers"), join(target, "_headers"));
  console.log(`Staged ${packSize} pack bytes, ${replaySize} replay default bytes and ${revealSize} explicit reveal bytes`);
}
