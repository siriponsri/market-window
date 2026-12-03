// Stage only the optional sealed research sidecar, without changing the base pack.
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const trusted = JSON.parse(readFileSync(join(root, "pins.json"), "utf8"));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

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

export function stageResearch(target) {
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

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Explicit build stages are prepared by stage-pack.mjs, including deliberate absence tests.
  if (!process.env.TAURI_ENV_PLATFORM && !process.env.MW_STAGE_DIR) stageResearch(join(root, "public"));
}
