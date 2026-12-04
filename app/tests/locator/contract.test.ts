import { describe, expect, it } from "vitest";
import fixture from "../../src/lib/locator/fixture.synthetic.json";
import { checkLocatorPack, LOCATOR_VERSION, unresolvedCount } from "../../src/lib/locator/contract.ts";

const copy = () => structuredClone(fixture) as any;
const errorsOf = (pack: unknown) => {
  const out = checkLocatorPack(pack);
  return out.ok ? [] : out.errors;
};

describe("evidence locator contract", () => {
  it("accepts the synthetic fixture and labels it synthetic", () => {
    const out = checkLocatorPack(fixture);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.pack.version).toBe(LOCATOR_VERSION);
    expect(out.pack.synthetic).toBe(true);
    expect(out.pack.meta.legal_clearance_issued).toBe(false);
    expect(unresolvedCount(out.pack)).toBe(1);
  });

  it("keeps every fixture string visibly synthetic", () => {
    const strings: string[] = [];
    const walk = (v: unknown, key = "") => {
      if (typeof v === "string" && ["text", "quote", "doc_id", "source_dataset", "method_version"].includes(key)) strings.push(v);
      else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
      else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => walk(x, k));
    };
    walk(fixture);
    expect(strings.length).toBeGreaterThan(8);
    for (const s of strings) expect(s, s).toMatch(/SYNTHETIC|synthetic|fictional/);
  });

  it("rejects a pack that claims legal clearance", () => {
    const pack = copy();
    pack.meta.legal_clearance_issued = true;
    expect(errorsOf(pack)).toContain("meta.legal_clearance_issued must be false");
    delete pack.meta.legal_clearance_issued;
    expect(errorsOf(pack)).toContain("meta.legal_clearance_issued must be false");
  });

  it("rejects a wrong version and non-objects", () => {
    const pack = copy();
    pack.version = "mw-locator/9.9.9";
    expect(errorsOf(pack)[0]).toMatch(/version must be/);
    expect(checkLocatorPack(null).ok).toBe(false);
    expect(checkLocatorPack([]).ok).toBe(false);
  });

  it("ties the status to the passages", () => {
    const resolvedEmpty = copy();
    resolvedEmpty.claim.limitations[0].passages = [];
    expect(errorsOf(resolvedEmpty).join()).toMatch(/resolved but lists no passage/);
    const unresolvedFull = copy();
    unresolvedFull.claim.limitations[2].passages = copy().claim.limitations[1].passages;
    expect(errorsOf(unresolvedFull).join()).toMatch(/unresolved but lists passages/);
  });

  it("rejects a status outside the closed set", () => {
    const pack = copy();
    pack.claim.limitations[0].status = "CLEARED";
    expect(errorsOf(pack).join()).toMatch(/closed set/);
  });

  it("requires ranks that are unique and ascending from 1", () => {
    const pack = copy();
    pack.claim.limitations[0].passages[1].rank = 1;
    expect(errorsOf(pack).join()).toMatch(/rank must be 2/);
    pack.claim.limitations[0].passages[1].rank = 3;
    expect(errorsOf(pack).join()).toMatch(/rank must be 2/);
  });

  it("requires a document, a known locator kind, a quote, a dataset and a licence", () => {
    const pack = copy();
    const p = pack.claim.limitations[0].passages[0];
    p.doc_id = "";
    p.locator.kind = "sentence";
    p.quote = " ";
    delete p.source_dataset;
    delete p.licence;
    const found = errorsOf(pack).join("|");
    for (const part of ["doc_id", "locator", "quote", "source_dataset", "licence"]) expect(found).toContain(part);
  });

  it("requires limitation ids to be unique and indexes to run from 1", () => {
    const pack = copy();
    pack.claim.limitations[1].id = pack.claim.limitations[0].id;
    pack.claim.limitations[2].index = 7;
    const found = errorsOf(pack).join("|");
    expect(found).toMatch(/is repeated/);
    expect(found).toMatch(/index must be 3/);
  });

  it("requires a claim with at least one limitation and a valid run date", () => {
    const pack = copy();
    pack.claim.limitations = [];
    pack.meta.run_date = "6 Dec 2026";
    const found = errorsOf(pack).join("|");
    expect(found).toMatch(/non-empty array/);
    expect(found).toMatch(/run_date/);
  });
});
