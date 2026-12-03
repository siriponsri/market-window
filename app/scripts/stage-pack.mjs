// Stage a verified pack for the web build (public/pack) and the desktop bundle (src-tauri/resources/pack).
// Usage: node scripts/stage-pack.mjs <pack-dir | fixture> [web|desktop|both]
// The manifest must hash to a value in pins.json. Nothing is staged otherwise.
import { createHash } from "node:crypto";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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

const researchRoot = join(root, "../data-pack/research/editions/research-v1");
const researchLimits = {
  "manifest.json": 128 * 1024, "fields.json": 2 * 1024 * 1024,
  "sources.json": 128 * 1024, "receipts.json": 128 * 1024, NOTICE: 16 * 1024,
};
const researchNames = Object.keys(researchLimits);
const readResearchMember = (dir, name) => {
  const file = join(dir, name);
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.size > researchLimits[name]) throw new Error("Invalid research member " + name);
  const bytes = readFileSync(file);
  if (bytes.length !== stat.size) throw new Error("Changed research member " + name);
  return bytes;
};
const researchBytes = new Map();
if (existsSync(researchRoot)) {
  if (!lstatSync(researchRoot).isDirectory() ||
      !/^[a-f0-9]{64}$/u.test(trusted.research) ||
      readdirSync(researchRoot).sort().join() !== [...researchNames].sort().join()) throw new Error("Invalid research edition inventory");
  const bytes = readResearchMember(researchRoot, "manifest.json");
  if (sha(bytes) !== trusted.research) throw new Error("Invalid research manifest pin");
  const manifest = JSON.parse(bytes);
  if (manifest.version !== "mw-research/1.0.0" || manifest.asOf !== trusted.researchAsOf ||
      Object.keys(manifest.files).sort().join() !== researchNames.slice(1).sort().join()) throw new Error("Invalid research manifest");
  researchBytes.set("manifest.json", bytes);
  for (const name of researchNames.slice(1)) {
    const content = readResearchMember(researchRoot, name);
    const pin = manifest.files[name];
    if (pin.sizeBytes !== content.length || pin.sha256 !== sha(content)) throw new Error("Invalid research member " + name);
    researchBytes.set(name, content);
  }
}

function stageResearch(target) {
  if (!researchBytes.size) return;
  const shelf = join(target, "research");
  const active = join(shelf, trusted.research);
  mkdirSync(shelf, { recursive: true });
  const verify = () => {
    if (!lstatSync(active).isDirectory() || readdirSync(active).sort().join() !== [...researchNames].sort().join()) {
      throw new Error("Invalid staged research inventory");
    }
    for (const [name, bytes] of researchBytes) {
      if (!readResearchMember(active, name).equals(bytes)) throw new Error("Existing staged research edition differs from its pin");
    }
  };
  if (existsSync(active)) return verify();
  const next = mkdtempSync(join(shelf, ".staging-"));
  try {
    for (const [name, bytes] of researchBytes) writeFileSync(join(next, name), bytes, { flag: "wx" });
    try {
      renameSync(next, active);
    } catch (error) {
      if (!existsSync(active)) throw error;
      verify();
    }
  } finally {
    if (existsSync(next) && dirname(next) === resolve(shelf)) rmSync(next, { recursive: true });
  }
}

if (!["web", "desktop", "both"].includes(where)) throw new Error(`Unknown staging target ${where}`);
const staged = process.env.MW_STAGE_DIR && resolve(process.env.MW_STAGE_DIR);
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
  const next = mkdtempSync(join(editions, ".staging-"));
  try {
    for (const name of g3Files) {
      mkdirSync(dirname(join(next, name)), { recursive: true });
      cpSync(join(g3Root, name), join(next, name));
    }
    renameSync(next, active);
  } finally {
    if (existsSync(next) && dirname(next) === resolve(editions)) rmSync(next, { recursive: true });
  }
}

for (const target of targets) {
  stageSidecars(target);
  stageResearch(target);
  const packSize = stage(join(target, "pack"), dir, ["manifest.json", ...names]);
  const replaySize = stage(join(target, "replay/default"), replayDir, ["manifest.json", ...defaultFiles.map(([name]) => name)]);
  const revealSize = stage(join(target, "replay/reveals"), join(replay, "reveals"), revealFiles);
  if (staged && target === join(staged, "web")) cpSync(join(root, "public/_headers"), join(target, "_headers"));
  console.log(`Staged ${packSize} pack bytes, ${replaySize} replay default bytes and ${revealSize} explicit reveal bytes`);
}
