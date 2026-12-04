import { describe, expect, it } from "vitest";
import edition from "../../src/lib/edition/fixture.synthetic.json";
import forecast from "../../src/lib/forecast/fixture.synthetic.json";
import locator from "../../src/lib/locator/fixture.synthetic.json";
import { bindEdition, checkEdition, EDITION_VERSION } from "../../src/lib/edition/contract.ts";
import { checkForecast } from "../../src/lib/forecast/contract.ts";
import { checkLocatorPack } from "../../src/lib/locator/contract.ts";
import { resolveBundle } from "../../src/lib/edition/synthetic.svelte.ts";

const copy = <T>(v: T) => structuredClone(v) as any;
const errorsOf = (value: unknown) => {
  const out = checkEdition(value);
  return out.ok ? [] : out.errors;
};
const records = () => {
  const f = checkForecast(forecast);
  const p = checkLocatorPack(locator);
  if (!f.ok || !p.ok) throw new Error("fixture records must be valid");
  return { forecast: f.record, pack: p.pack };
};
const bind = (e: any, over: Partial<{ current: any; forecast: any; pack: any }> = {}) => {
  const ok = checkEdition(e);
  if (!ok.ok) throw new Error(ok.errors.join());
  return bindEdition(ok.edition, { current: ok.edition.binding, ...records(), ...over });
};

describe("dossier edition contract", () => {
  it("accepts the synthetic fixture, bound to current records", () => {
    expect(errorsOf(edition)).toEqual([]);
    expect(copy(edition).version).toBe(EDITION_VERSION);
    expect(bind(copy(edition))).toEqual({ state: "current", reasons: [] });
  });

  it("always records legal clearance as false", () => {
    const e = copy(edition);
    e.legal_clearance_issued = true;
    expect(errorsOf(e)).toContain("legal_clearance_issued must be false");
    delete e.legal_clearance_issued;
    expect(errorsOf(e)).toContain("legal_clearance_issued must be false");
  });

  it("refuses a noncommercial model licence", () => {
    for (const licence of ["CC BY-NC 4.0", "Noncommercial research only", "non-commercial", "NXAI NC", "Research Use Only", "Academic Use Only", "No commercial use"]) {
      const e = copy(edition);
      e.model_manifest.licence = licence;
      expect(errorsOf(e).join("|"), licence).toMatch(/model_manifest licence/);
    }
    const ok = copy(edition);
    ok.model_manifest.licence = "Apache-2.0";
    expect(errorsOf(ok)).toEqual([]);
  });

  it("does not admit the synthetic model licence for a real edition", () => {
    const e = copy(edition);
    e.synthetic = false;
    expect(errorsOf(e).join("|")).toMatch(/model_manifest licence/);
  });

  it("needs real digests, a complete case binding and dated records", () => {
    const e = copy(edition);
    e.version = "mw-edition/0.1.0";
    e.sources[0].sha256 = "abc";
    e.model_manifest.sha256 = "";
    delete e.binding.packetSha256;
    e.as_of = "6 Dec";
    const found = errorsOf(e).join("|");
    for (const part of [`version must be ${EDITION_VERSION}`, "sources[0]", "model_manifest", "binding.packetSha256", "as_of"]) expect(found).toContain(part);
  });

  it("rejects records dated after the as-of date", () => {
    const e = copy(edition);
    e.as_of = "2026-11-01";
    const found = errorsOf(e).join("|");
    expect(found).toMatch(/sources\[0\] was retrieved after the as-of date/);
    expect(found).toMatch(/forecasts\[0\] was issued after the as-of date/);
    expect(found).toMatch(/locator_sets\[0\] was run after the as-of date/);
  });

  it("rejects an unresolved row for a locator set the edition does not bind", () => {
    const e = copy(edition);
    e.unresolved_rows[0].locator_set_id = "OTHER";
    expect(errorsOf(e).join("|")).toMatch(/names a locator set the edition does not bind/);
  });

  it("checks verifier actions", () => {
    const e = copy(edition);
    e.verifier_actions[0].status = "closed";
    expect(errorsOf(e).join("|")).toMatch(/verifier_actions\[0\]/);
  });

  it("is STALE when the case binding differs from the live case", () => {
    const e = checkEdition(copy(edition));
    if (!e.ok) throw new Error("fixture");
    const current = { ...e.edition.binding, packetSha256: "1".repeat(64) };
    const out = bindEdition(e.edition, { current, ...records() });
    expect(out.state).toBe("STALE");
    expect(out.reasons.join()).toMatch(/packetSha256/);
  });

  it("is STALE when the forecast or the locator set is newer than the edition", () => {
    const e = copy(edition);
    e.as_of = "2026-12-01";
    e.forecasts[0].issue_date = "2026-12-01";
    e.locator_sets[0].run_date = "2026-12-01";
    const out = bind(e);
    expect(out.state).toBe("STALE");
    expect(out.reasons.join("|")).toMatch(/forecast was issued after/);
    expect(out.reasons.join("|")).toMatch(/locator set was run after/);
  });

  it("is INVALID when the lists of the edition disagree with the records", () => {
    const e1 = copy(edition);
    e1.scenario_ids = ["SYN-SC-A"];
    expect(bind(e1).state).toBe("INVALID");
    const e2 = copy(edition);
    e2.unresolved_rows = [];
    const out = bind(e2);
    expect(out.state).toBe("INVALID");
    expect(out.reasons.join()).toMatch(/unresolved rows/);
    const e3 = copy(edition);
    e3.locator_sets[0].id = "OTHER";
    e3.unresolved_rows[0].locator_set_id = "OTHER";
    expect(bind(e3).state).toBe("INVALID");
    const e4 = copy(edition);
    e4.forecasts[0].issue_date = "2026-12-05";
    expect(bind(e4).state).toBe("INVALID");
  });

  it("is INVALID when a bound record is missing", () => {
    expect(bind(copy(edition), { forecast: null }).state).toBe("INVALID");
    expect(bind(copy(edition), { pack: null }).state).toBe("INVALID");
  });

  it("is INVALID when the edition references a different forecast on the same issue date", () => {
    const e = {
      ...edition,
      forecasts: edition.forecasts.map((reference) => ({ ...reference, id: "SYNTHETIC-OTHER-FORECAST" })),
    };
    const out = resolveBundle(e, forecast, locator, (checked) => checked.binding);
    if (!out.ok) throw new Error(out.errors.join("\n"));
    expect(out.binding).toEqual({
      state: "INVALID",
      reasons: ["The forecast ID and issue date do not match a forecast this edition binds."],
    });
  });

  it("is INVALID when the locator claim matches but the run date differs", () => {
    const e = copy(edition);
    e.locator_sets[0].run_date = "2026-12-05";
    const out = bind(e);
    expect(out.state).toBe("INVALID");
    expect(out.reasons.join()).toMatch(/locator set/);
  });

  it.each(["id", "retrieved_on"])("is INVALID when a forecast source has an unbound %s", (key) => {
    const e = copy(edition);
    e.sources[0][key] = key === "id" ? "OTHER" : "2026-11-29";
    const out = bind(e);
    expect(out.state).toBe("INVALID");
    expect(out.reasons.join()).toMatch(/Source SYN-SRC-1.*not bound/);
  });

  it("compares unresolved IDs as elements even when an ID contains a pipe", () => {
    const e = copy(edition);
    const p = copy(locator);
    p.claim.limitations.find((l: { status: string }) => l.status === "UNRESOLVED_LIMITATION").id = "A|B";
    const checked = checkLocatorPack(p);
    if (!checked.ok) throw new Error(checked.errors.join("\n"));
    const [row] = e.unresolved_rows;
    e.unresolved_rows = [{ ...row, limitation_id: "A" }, { ...row, limitation_id: "B" }];
    const out = bind(e, { pack: checked.pack });
    expect(out.state).toBe("INVALID");
    expect(out.reasons.join()).toMatch(/unresolved rows/);
  });

  it("reports a stale binding and rejects malformed forecast input", () => {
    const stale = resolveBundle(edition, forecast, locator, (e) => ({ ...e.binding, specId: "OTHER" }));
    expect(stale.ok && stale.binding.state).toBe("STALE");
    const bad = copy(forecast);
    bad.currency = "";
    const out = resolveBundle(edition, bad, locator, (e) => e.binding);
    expect(out.ok).toBe(false);
    expect(!out.ok && out.errors.join()).toMatch(/forecast: currency/);
  });
});
