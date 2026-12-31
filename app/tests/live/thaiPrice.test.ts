import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, configureFetcher, resetFetcher } from "../../src/lib/live/fetcher";
import {
  THAI_PRICE_PATH,
  THAI_PRICE_SOURCE,
  estimateAtMedian,
  fetchThaiPrices,
  findThaiPriceCandidates,
  shortHash,
  thaiPriceUrl,
  type ThaiPriceData,
  type ThaiPriceRow,
} from "../../src/lib/live/thaiPrice";
import recorded from "./fixtures/thai/recorded-median-prices.json";

const fixture = recorded as ThaiPriceData;
const rows = fixture.rows;

function row(overrides: Partial<ThaiPriceRow> & { id: string; nameEn: string }): ThaiPriceRow {
  return {
    strength: "500 mg",
    dosageForm: "tab",
    unit: "1 เม็ด",
    priceThb: 1,
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("Thai MOPH median price matching", () => {
  it("matches the query as a salt prefix and ranks single-ingredient rows above combinations", () => {
    const found = findThaiPriceCandidates("metformin", rows);
    expect(found).toHaveLength(9);
    expect(found.map((candidate) => candidate.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const single = found.slice(0, 5);
    const combos = found.slice(5);
    expect(single.every((candidate) => candidate.row.nameEn === "Metformin hydrochloride")).toBe(true);
    expect(single.every((candidate) => candidate.match === "salt" && candidate.score === 92)).toBe(true);
    expect(combos.every((candidate) => candidate.match === "combination" && candidate.row.nameEn.includes("+"))).toBe(true);
    expect(combos.every((candidate) => candidate.score < single[0].score)).toBe(true);
    // The ranked list keeps the source row values unchanged.
    expect(found[0].row).toMatchObject({ strength: "500 mg", dosageForm: "tab", unit: "1 เม็ด", priceThb: 0.4 });
  });

  it("matches case-insensitively and treats a query with a salt as exact against the salt row", () => {
    const upper = findThaiPriceCandidates("METFORMIN HYDROCHLORIDE", rows);
    expect(upper).toHaveLength(9);
    expect(upper.slice(0, 5).every((candidate) => candidate.match === "exact" && candidate.score === 100)).toBe(true);
    expect(upper[0].row.nameEn).toBe("Metformin hydrochloride");
    expect(findThaiPriceCandidates("mEtFoRmIn", rows)).toHaveLength(9);
  });

  it("returns the base row when the query carries a salt, and handles alternative salt spelling", () => {
    const mixed = [
      row({ id: "a", nameEn: "Metformin", strength: "500 mg", priceThb: 0.35 }),
      ...rows.slice(0, 1),
    ];
    const fromSaltQuery = findThaiPriceCandidates("metformin hydrochloride", mixed);
    const base = fromSaltQuery.find((candidate) => candidate.row.id === "a");
    expect(base?.match).toBe("base");
    expect(base?.score).toBe(88);
    expect(base?.rank).toBe(2); // the exact salt row stays first

    const fromHcl = findThaiPriceCandidates("metformin hcl", rows.slice(0, 1));
    expect(fromHcl).toHaveLength(1);
    expect(fromHcl[0].row.nameEn).toBe("Metformin hydrochloride");
    expect(fromHcl[0].match).toBe("salt");
  });

  it("matches whole tokens only and never by substring", () => {
    const custom = [
      row({ id: "m1", nameEn: "Metformins" }),
      row({ id: "m2", nameEn: "Metformin XR" }),
      row({ id: "m3", nameEn: "Metformin+Dapagliflozin", strength: "500 mg+5 mg" }),
      row({ id: "m4", nameEn: "Chlorpromazine hydrochloride" }),
    ];
    const found = findThaiPriceCandidates("metformin", custom);
    expect(found.map((candidate) => candidate.row.id)).toEqual(["m2", "m3"]);
    expect(found[0].match).toBe("prefix");
    expect(found[1].match).toBe("combination");
    expect(findThaiPriceCandidates("metform", custom)).toEqual([]);
    expect(findThaiPriceCandidates("chloride", custom)).toEqual([]);
    expect(findThaiPriceCandidates("metformins", custom).map((candidate) => candidate.row.id)).toEqual(["m1"]);
  });

  it("matches parenthetical aliases as whole tokens", () => {
    const custom = [row({ id: "hctz", nameEn: "Hydrochlorothiazide (HCTZ)" })];
    const found = findThaiPriceCandidates("hctz", custom);
    expect(found).toHaveLength(1);
    expect(found[0].match).toBe("alias");
    expect(findThaiPriceCandidates("hydrochlorothiazide", custom)[0].match).toBe("prefix");
  });

  it("ranks exact before salt, prefix and combination regardless of source order", () => {
    const custom = [
      row({ id: "combo", nameEn: "Metformin+Dapagliflozin", strength: "500 mg+5 mg" }),
      row({ id: "salt", nameEn: "Metformin hydrochloride" }),
      row({ id: "exact", nameEn: "Metformin" }),
      row({ id: "prefix", nameEn: "Metformin XR" }),
    ];
    const found = findThaiPriceCandidates("metformin", custom);
    expect(found.map((candidate) => candidate.row.id)).toEqual(["exact", "salt", "prefix", "combo"]);
    expect(found.map((candidate) => candidate.score)).toEqual([100, 92, 80, 60]);
  });

  it("returns an empty list for an unknown ingredient, empty rows or an empty query", () => {
    expect(findThaiPriceCandidates("apixaban", rows)).toEqual([]);
    expect(findThaiPriceCandidates("metformin", [])).toEqual([]);
    expect(findThaiPriceCandidates("", rows)).toEqual([]);
    expect(findThaiPriceCandidates("   + / ", rows)).toEqual([]);
  });
});

describe("Thai median price value", () => {
  it("multiplies units by the median price per unit and rounds to satang", () => {
    expect(estimateAtMedian(1000, 0.4)).toBe(400);
    expect(estimateAtMedian(2500, 7.13)).toBe(17825);
    expect(estimateAtMedian(7, 0.07)).toBe(0.49);
    expect(estimateAtMedian(3, 0.335)).toBe(1.01);
    expect(estimateAtMedian(1, 0)).toBe(0);
  });

  it("returns null for a missing price or a non-positive quantity", () => {
    expect(estimateAtMedian(1000, null)).toBeNull();
    expect(estimateAtMedian(0, 0.4)).toBeNull();
    expect(estimateAtMedian(-5, 0.4)).toBeNull();
    expect(estimateAtMedian(Number.NaN, 0.4)).toBeNull();
    expect(estimateAtMedian(Number.POSITIVE_INFINITY, 0.4)).toBeNull();
    expect(estimateAtMedian(1000, Number.NaN)).toBeNull();
  });

  it("shortens the source hash to twelve characters", () => {
    expect(shortHash(fixture.source.sourceSha256)).toBe("6493556d5ded");
  });
});

describe("Thai median price envelope", () => {
  beforeEach(() => {
    resetFetcher();
    clearCache();
    configureFetcher({ now: () => new Date("2026-12-21T09:00:00.000Z"), sleep: async () => {} });
  });

  afterEach(() => {
    resetFetcher();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("builds the URL from BASE_URL and the bundled path", () => {
    expect(thaiPriceUrl()).toBe(`${import.meta.env.BASE_URL}${THAI_PRICE_PATH}`);
    expect(thaiPriceUrl("/sub")).toBe("/sub/thai/median-prices-20261116.json");
    expect(thaiPriceUrl("/sub/")).toBe("/sub/thai/median-prices-20261116.json");
  });

  it("loads the bundled JSON through the fetcher envelope with the Thai MOPH source label", async () => {
    const calls: string[] = [];
    configureFetcher({
      fetchImpl: async (url) => {
        calls.push(url);
        return jsonResponse(fixture);
      },
    });
    const envelope = await fetchThaiPrices();
    expect(calls).toEqual([thaiPriceUrl()]);
    expect(envelope.error).toBeUndefined();
    expect(envelope.source).toBe("Thai MOPH median drug prices (16 Nov 2026)");
    expect(envelope.source).toBe(THAI_PRICE_SOURCE);
    expect(envelope.url).toBe(thaiPriceUrl());
    expect(envelope.fetchedAt).toBe("2026-12-21T09:00:00.000Z");
    expect(envelope.data?.source.announcementDate).toBe("2026-11-16");
    expect(envelope.data?.rows).toHaveLength(9);
    expect(envelope.data?.rows[0]).toMatchObject({ nameEn: "Metformin hydrochloride", strength: "500 mg", priceThb: 0.4 });
  });

  it("returns an error envelope on HTTP 404 without throwing", async () => {
    configureFetcher({
      fetchImpl: async () => jsonResponse({ error: { message: "Not found" } }, 404),
    });
    const envelope = await fetchThaiPrices();
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(404);
    expect(envelope.error).toBe("HTTP 404: Not found");
    expect(envelope.source).toBe(THAI_PRICE_SOURCE);
    expect(envelope.url).toBe(thaiPriceUrl());
  });

  it("retries a 500 once and then returns the error envelope", async () => {
    let calls = 0;
    configureFetcher({
      fetchImpl: async () => {
        calls += 1;
        return jsonResponse({ error: "upstream" }, 500);
      },
    });
    const envelope = await fetchThaiPrices();
    expect(calls).toBe(2);
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(500);
    expect(envelope.error).toBe("HTTP 500: upstream");
  });

  it("rejects a 200 payload without the expected rows and source shape", async () => {
    configureFetcher({
      fetchImpl: async () => jsonResponse({ rows: "not an array" }),
    });
    const envelope = await fetchThaiPrices();
    expect(envelope.data).toBeNull();
    expect(envelope.error).toBe("Invalid Thai median price data");
    expect(envelope.source).toBe(THAI_PRICE_SOURCE);
  });
});
