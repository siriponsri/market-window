import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { openPack } from "../src/lib/packReader.ts";
import { buildDossier, searchDrugs, summarize } from "../src/lib/view.ts";
import { dayNumber, durationText, formatDay, localDay, monthsAndDays, parseDay } from "../src/lib/dates.ts";
import { FIXTURE_DIR, FULL_PACK_DIR, REVEAL_FILE, dirReader, fixturePin } from "./helpers.ts";

const pack = await openPack(dirReader(FIXTURE_DIR), [fixturePin()]);
const revealDate: string = JSON.parse(readFileSync(REVEAL_FILE, "utf8")).first_final_anda_date;

describe("views", () => {
  it("summarizes the pack", () => {
    const s = summarize(pack);
    expect([s.roster_size, s.capacity, s.kind]).toEqual([5, 1, "historical_fixture"]);
  });

  it("searches by name, collapsing whitespace and ignoring case", () => {
    expect(searchDrugs(pack, "  sample   2 ").hits[0].drug_id).toBe("FICTIONAL SAMPLE 2");
    expect(searchDrugs(pack, "nothing").total).toBe(0);
    expect(searchDrugs(pack, "").mode).toBe("queue");
  });

  it("ranks by M3 native score with competition ranks", () => {
    for (const i of [0, 1] as const) {
      for (const row of pack.forecasts[i].rows) {
        const above = pack.forecasts[i].rows.filter((o) => o.claims.m3.native > row.claims.m3.native).length;
        expect(pack.m3Ranks[i].get(row.drug_id)).toBe(above + 1);
      }
    }
  });

  it("returns null for a drug outside the pack", () => {
    expect(buildDossier(pack, "NOT IN PACK")).toBeNull();
  });

  it.skipIf(!FULL_PACK_DIR || !existsSync(FULL_PACK_DIR))("full pack: queue head has 10 hits, rank 1 inside budget", async () => {
    const { sha } = await import("./helpers.ts");
    const full = await openPack(dirReader(FULL_PACK_DIR), [sha(readFileSync(FULL_PACK_DIR + "/manifest.json"))]);
    const head = searchDrugs(full, "");
    expect(head.hits).toHaveLength(10);
    expect(head.hits[0].budget_24).toBe("inside");
    expect(head.total).toBe(130);
  });
});

// Regression for the observed predecessor leak: its References screen listed a later ANDA locator
// before reveal. No default view may carry an outcome, a later-dated source or a hidden count.
describe("reveal safety: no outcome or later-dated field reaches any default view", () => {
  const everything = JSON.stringify([
    summarize(pack),
    searchDrugs(pack, ""),
    searchDrugs(pack, "sample"),
    ...pack.identities.map((i) => buildDossier(pack, i.drug_id)),
  ]);

  it("contains no reveal key, outcome source or reveal date", () => {
    for (const forbidden of ["first_final_anda_date", '"outcome"', "fictional-event", "anda", revealDate]) {
      expect(everything.toLowerCase()).not.toContain(forbidden.toLowerCase());
    }
  });

  it("the references list holds only visible claims and admitted sources dated on or before the cutoff", () => {
    for (const id of pack.identities) {
      const view = buildDossier(pack, id.drug_id)!;
      expect(view.citations).toHaveLength(4); // roster, identity, M3 at 12 and 24 months: no hidden count
      for (const c of view.citations) {
        expect(["roster", "identity", "m3"]).toContain(c.source.source_id);
        expect(c.source.evidence_through <= view.release.cutoff).toBe(true);
        expect(c.source.published_on <= view.release.cutoff).toBe(true);
      }
    }
  });

  it("the only dates after the cutoff are the two horizon ends", () => {
    const dates = everything.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
    const allowed = new Set(pack.metadata.horizons.map((h) => h.ends_on));
    for (const d of dates) if (d > pack.metadata.cutoff) expect(allowed.has(d)).toBe(true);
  });
});

describe("dates", () => {
  it("takes today from the reader's own clock, not from UTC", () => {
    expect(localDay(new Date(2026, 11, 26, 0, 30))).toBe("2026-12-26");
    expect(localDay(new Date(2026, 11, 26, 23, 30))).toBe("2026-12-26");
  });
  it("formats English and Thai (Buddhist year)", () => {
    expect(formatDay("2028-11-27", "en")).toBe("27 Nov 2028");
    expect(formatDay("2028-11-27", "th")).toBe("27 พ.ย. 2571");
  });
  it("rejects impossible days", () => {
    expect(parseDay("2027-02-29")).toBeNull();
    expect(parseDay("2028-02-29")).not.toBeNull();
    expect(parseDay("2028-13-01")).toBeNull();
  });
  it("measures the uncovered span in months and days", () => {
    expect(monthsAndDays("2028-11-27", "2029-03-01")).toEqual({ months: 3, days: 2 });
    expect(durationText({ months: 3, days: 2 }, "en")).toBe("3 months and 2 days");
    expect(durationText({ months: 1, days: 0 }, "th")).toBe("1 เดือน");
    expect(dayNumber("2029-03-01") - dayNumber("2028-11-27")).toBe(94);
  });
});
