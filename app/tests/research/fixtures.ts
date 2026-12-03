import type { Binding, ResearchQuery, SpecHeader } from "../../src/lib/research/contract.ts";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

export const app = fileURLToPath(new URL("../../", import.meta.url));
export const root = fileURLToPath(new URL("../../../", import.meta.url));
export const fixtureBase = join(root, "data-pack", "fixtures", "replay-v1", "default");
export const productionDir = join(root, "data-pack", "research", "editions", "research-v1");
export const installedPins = JSON.parse(readFileSync(join(app, "pins.json"), "utf8"));
type Seed = {
  fixture: string;
  query: ResearchQuery;
  manifest: Record<string, unknown>;
  document: { header: SpecHeader; fields: { id: string; source: { locator: string } }[] };
  sources: Record<string, unknown>;
  receipts: Record<string, unknown>;
};

export const seed: Seed = JSON.parse(readFileSync(join(root, "data-pack", "research", "fixtures", "FIXTURE-release.json"), "utf8"));
export const hash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const bytes = (value: unknown) => Buffer.from(JSON.stringify(value), "utf8");

export const reader = (dir: string) => async (name: string) => readFileSync(join(dir, name));

export function fixture(change: (copy: Seed) => void = () => {}) {
  const copy = structuredClone(seed);
  change(copy);
  const files = new Map([
    ["fields.json", bytes(copy.document)], ["sources.json", bytes(copy.sources)],
    ["receipts.json", bytes(copy.receipts)], ["NOTICE", Buffer.from("FIXTURE. Fictional evidence.\n")],
  ]);
  copy.manifest.files = Object.fromEntries([...files].map(([name, content]) => [name, { sizeBytes: content.length, sha256: hash(content) }]));
  const manifest = bytes(copy.manifest);
  files.set("manifest.json", manifest);
  return {
    files, pin: hash(manifest), query: copy.query,
    read: async (name: string) => {
      const content = files.get(name);
      if (!content) throw new Error("Missing fixture member");
      return content;
    },
  };
}

export const releaseQuery: ResearchQuery & { binding: Binding } = {
  baseDigest: installedPins.packs["replay-v1"], asOf: "2026-12-03",
  binding: JSON.parse(readFileSync(join(productionDir, "fields.json"), "utf8")).header.binding,
};
