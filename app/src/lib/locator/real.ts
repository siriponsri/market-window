// The real evidence pack: FiNE-Patents TRAIN claims (CC BY 4.0, Bosch Research, attribution required)
// with Engine 2 predictions, built by tools/locator-pack/build_fine_pack.py. Every claim is validated with
// checkLocatorPack before it reaches the screen. The pack is a research sample, not a dossier case, so it
// carries no edition binding.

import raw from "./real/fine-train-pack.json";
import { checkLocatorPack, type LocatorPack } from "./contract.ts";

export type Attribution = {
  dataset: string;
  owner: string;
  source: string;
  commit: string;
  licence: string;
  licence_url: string;
  split: string;
  changes: string;
};

export type RealPacks =
  | { ok: false; errors: string[] }
  | { ok: true; attribution: Attribution; engineArm: string; packs: LocatorPack[] };

export function readRealPacks(value: unknown): RealPacks {
  const v = value as { attribution?: Attribution; engine?: { arm?: string }; packs?: unknown[] } | null;
  if (!v || !v.attribution || !Array.isArray(v.packs) || v.packs.length === 0) return { ok: false, errors: ["real pack file is incomplete"] };
  const errors: string[] = [];
  const packs: LocatorPack[] = [];
  v.packs.forEach((p, i) => {
    const out = checkLocatorPack(p);
    if (!out.ok) errors.push(...out.errors.map((e) => `claim ${i + 1}: ${e}`));
    else if (out.pack.synthetic) errors.push(`claim ${i + 1}: a real pack must not be marked synthetic`);
    else packs.push(out.pack);
  });
  if (!/^CC BY 4\.0$/.test(v.attribution.licence)) errors.push("attribution: licence must be CC BY 4.0");
  if (v.attribution.split !== "train") errors.push("attribution: only the TRAIN split may ship");
  if (errors.length) return { ok: false, errors };
  return { ok: true, attribution: v.attribution, engineArm: v.engine?.arm ?? "", packs };
}

export const REAL = readRealPacks(raw);
