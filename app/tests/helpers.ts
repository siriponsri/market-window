import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { type ReadFile } from "../src/lib/packReader.ts";

const here = dirname(fileURLToPath(import.meta.url));
export const FIXTURE_DIR = join(here, "../../data-pack/fixtures/replay-v1/default");
export const REVEAL_FILE = join(here, "../../data-pack/fixtures/replay-v1/reveal.json");
/** Optional full Track A pack staged by the maintainer (never committed). */
export const FULL_PACK_DIR = process.env.MW_FULL_PACK_DIR ?? "";

export const sha = (bytes: Uint8Array | string) => createHash("sha256").update(bytes).digest("hex");

export function fixturePin(): string {
  return sha(readFileSync(join(FIXTURE_DIR, "manifest.json")));
}

/** Reader over a directory with in-memory replacements, as a tampered download would look. */
export function dirReader(dir: string, overrides: Record<string, Uint8Array> = {}): ReadFile {
  return async (name) => {
    if (name in overrides) return overrides[name];
    const path = join(dir, name);
    if (!existsSync(path)) throw new Error(`Missing file: ${name}`);
    return new Uint8Array(readFileSync(path));
  };
}

/**
 * Rewrite members and recompute the manifest so every hash matches. Returns the overrides and the
 * new manifest hash, which stands in for a compromised trusted channel.
 */
export function rehash(
  dir: string,
  edit: (name: string, text: string) => string,
): { overrides: Record<string, Uint8Array>; pin: string } {
  const overrides: Record<string, Uint8Array> = {};
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
  for (const name of Object.keys(manifest.files)) {
    const text = readFileSync(join(dir, name), "utf8");
    const bytes = new TextEncoder().encode(edit(name, text));
    overrides[name] = bytes;
    manifest.files[name] = { sha256: sha(bytes), size_bytes: bytes.length };
  }
  const mbytes = new TextEncoder().encode(JSON.stringify(manifest) + "\n");
  overrides["manifest.json"] = mbytes;
  return { overrides, pin: sha(mbytes) };
}
