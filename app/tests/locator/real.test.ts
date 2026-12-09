import { describe, expect, it } from "vitest";
import raw from "../../src/lib/locator/real/fine-train-pack.json";
import { checkLocatorPack } from "../../src/lib/locator/contract.ts";
import { readRealPacks, REAL } from "../../src/lib/locator/real.ts";

const copy = () => structuredClone(raw) as any;

describe("real evidence pack (FiNE-Patents TRAIN, Engine 2)", () => {
  it("validates, holds 8 to 12 claims and is not synthetic", () => {
    expect(REAL.ok).toBe(true);
    if (!REAL.ok) return;
    expect(REAL.packs.length).toBeGreaterThanOrEqual(8);
    expect(REAL.packs.length).toBeLessThanOrEqual(12);
    for (const pack of REAL.packs) {
      expect(pack.synthetic).toBe(false);
      expect(pack.meta.legal_clearance_issued).toBe(false);
      expect(pack.version).toBe("mw-locator/0.1.0");
    }
  });

  it("carries the CC BY 4.0 attribution and only the TRAIN split", () => {
    if (!REAL.ok) throw new Error("pack unreadable");
    expect(REAL.attribution.licence).toBe("CC BY 4.0");
    expect(REAL.attribution.owner).toBe("Bosch Research");
    expect(REAL.attribution.split).toBe("train");
    expect(REAL.attribution.commit).toBe("33b4fc8a6e5871541a0e6c3997c17842c669e910");
    expect(REAL.attribution.source).toBe("https://github.com/boschresearch/fine-patents");
    for (const pack of REAL.packs)
      for (const lim of pack.claim.limitations)
        for (const p of lim.passages) {
          expect(p.licence).toContain("CC BY 4.0");
          expect(p.source_dataset).toContain("FiNE-Patents TRAIN");
        }
  });

  it("has resolved and unresolved limitations, with passages only where resolved", () => {
    if (!REAL.ok) throw new Error("pack unreadable");
    const all = REAL.packs.flatMap((p) => p.claim.limitations);
    expect(all.some((l) => l.status === "UNRESOLVED_LIMITATION")).toBe(true);
    expect(all.some((l) => l.status === "RESOLVED_CANDIDATE")).toBe(true);
    for (const l of all) expect(l.passages.length > 0).toBe(l.status === "RESOLVED_CANDIDATE");
    for (const pack of REAL.packs) expect(pack.claim.limitations.length).toBeGreaterThanOrEqual(3);
  });

  it("keeps quotes short and names a cited document and a numeric locator for every passage", () => {
    if (!REAL.ok) throw new Error("pack unreadable");
    for (const pack of REAL.packs)
      for (const lim of pack.claim.limitations)
        for (const p of lim.passages) {
          expect(p.quote.length).toBeLessThanOrEqual(264);
          expect(p.doc_id).toMatch(/^[A-Z]{2}\d+[A-Z0-9]*$/);
          expect(["paragraph", "claim"]).toContain(p.locator.kind);
          expect(p.locator.id).toMatch(/^\d+$/);
        }
  });

  it("keeps non-commercial data and private paths out of the committed file", () => {
    const text = JSON.stringify(raw);
    expect(text).not.toMatch(/DAPFAM|NC-SA|NonCommercial/i);
    expect(text).not.toMatch(/_private|[A-Za-z]:\\\\|\/Users\/|\\\\Users/);
  });

  it("rejects a pack that claims clearance, is marked synthetic, or comes from another split or licence", () => {
    const cleared = copy();
    cleared.packs[0].meta.legal_clearance_issued = true;
    expect(readRealPacks(cleared).ok).toBe(false);
    const synth = copy();
    synth.packs[1].synthetic = true;
    expect(readRealPacks(synth).ok).toBe(false);
    const test = copy();
    test.attribution.split = "test";
    expect(readRealPacks(test).ok).toBe(false);
    const nc = copy();
    nc.attribution.licence = "CC BY-NC-SA 4.0";
    expect(readRealPacks(nc).ok).toBe(false);
    expect(readRealPacks({ attribution: raw.attribution, packs: [] }).ok).toBe(false);
  });

  it("passes the shared checker claim by claim", () => {
    for (const pack of raw.packs) expect(checkLocatorPack(pack).ok).toBe(true);
  });
});
