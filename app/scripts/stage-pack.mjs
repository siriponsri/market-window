// Stage a verified pack for the web build (public/pack) and the desktop bundle (src-tauri/resources/pack).
// Usage: node scripts/stage-pack.mjs <pack-dir | fixture> [web|desktop|both]
// The manifest must hash to a value in pins.json. Nothing is staged otherwise.
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [source = "fixture", where = "both"] = process.argv.slice(2);
const dir = source === "fixture" ? join(root, "../data-pack/fixtures/replay-v1/default") : resolve(source);
const pins = Object.values(JSON.parse(readFileSync(join(root, "pins.json"), "utf8")).packs);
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

const targets = [];
if (where === "web" || where === "both") targets.push(join(root, "public/pack"));
if (where === "desktop" || where === "both") targets.push(join(root, "src-tauri/resources/pack"));
for (const target of targets) {
  if (existsSync(target)) rmSync(target, { recursive: true });
  mkdirSync(target, { recursive: true });
  for (const name of ["manifest.json", ...names]) cpSync(join(dir, name), join(target, name));
  const bytes = readdirSync(target).reduce((n, f) => n + statSync(join(target, f)).size, 0);
  console.log(`Staged ${names.length + 1} files (${bytes} bytes) into ${target.replace(root, ".")}`);
}
