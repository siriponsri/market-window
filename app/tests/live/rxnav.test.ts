import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { configureFetcher, resetFetcher } from "../../src/lib/live/fetcher";
import { approximateTermUrl, normaliseCandidates, resolveIngredient, RXNAV_SOURCE } from "../../src/lib/live/rxnav";
import approximateMetformin from "./fixtures/rxnav-approximate-metformin.json";
import approximateEliquis from "./fixtures/rxnav-approximate-eliquis.json";
import approximateNone from "./fixtures/rxnav-approximate-none.json";
import propertiesMetformin from "./fixtures/rxnav-properties-metformin.json";
import propertiesEliquis from "./fixtures/rxnav-properties-eliquis.json";
import allRelatedEliquis from "./fixtures/rxnav-allrelated-eliquis.json";
import { makeFetch } from "./test-utils";

describe("RxNav adapter", () => {
  beforeEach(() => {
    resetFetcher();
    configureFetcher({ now: () => new Date("2026-12-20T10:00:00.000Z"), sleep: async () => {} });
  });

  afterEach(() => {
    resetFetcher();
  });

  it("resolves a typed ingredient name to its IN ingredient and RxCUI", async () => {
    const { calls, fetchImpl } = makeFetch([
      { match: (url) => url.includes("approximateTerm.json?term=metformin"), body: approximateMetformin },
      { match: (url) => url.includes("/rxcui/6809/properties.json"), body: propertiesMetformin },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await resolveIngredient("  metformin ");
    expect(envelope.error).toBeUndefined();
    expect(envelope.source).toBe(RXNAV_SOURCE);
    expect(envelope.url).toBe(approximateTermUrl("metformin"));
    expect(envelope.fetchedAt).toBe("2026-12-20T10:00:00.000Z");
    expect(envelope.data?.query).toBe("metformin");
    expect(envelope.data?.ingredient).toEqual({ name: "metformin", rxcui: "6809", tty: "IN" });
    expect(envelope.data?.candidates).toHaveLength(1);
    expect(envelope.data?.candidates[0]).toMatchObject({ name: "metformin", rxcui: "6809", rank: 1 });
    expect(envelope.data?.candidates[0].score).toBeCloseTo(11.2038, 3);
    expect(envelope.urls).toHaveLength(2);
    expect(calls).toHaveLength(2);
  });

  it("maps a brand name to the ingredient through allrelated", async () => {
    const { calls, fetchImpl } = makeFetch([
      { match: (url) => url.includes("approximateTerm.json?term=Eliquis"), body: approximateEliquis },
      { match: (url) => url.includes("/rxcui/1364436/properties.json"), body: propertiesEliquis },
      { match: (url) => url.includes("/rxcui/1364436/allrelated.json"), body: allRelatedEliquis },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await resolveIngredient("Eliquis");
    expect(envelope.error).toBeUndefined();
    expect(envelope.data?.ingredient).toEqual({ name: "apixaban", rxcui: "1364430", tty: "IN" });
    expect(envelope.data?.candidates.map((candidate) => candidate.rxcui)).toEqual([
      "1364436",
      "1364440",
      "1364439",
      "1364438",
    ]);
    expect(envelope.data?.candidates[0]).toMatchObject({ name: "Eliquis", rank: 1 });
    expect(envelope.urls?.some((url) => url.endsWith("/allrelated.json"))).toBe(true);
    expect(calls).toHaveLength(3);
  });

  it("returns no ingredient and no error when there are no candidates", async () => {
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("approximateTerm.json"), body: approximateNone },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await resolveIngredient("zzzznotadrug");
    expect(envelope.error).toBeUndefined();
    expect(envelope.data).toEqual({ query: "zzzznotadrug", ingredient: null, candidates: [] });
  });

  it("rejects an empty typed name without fetching", async () => {
    const { calls, fetchImpl } = makeFetch([]);
    configureFetcher({ fetchImpl });
    const envelope = await resolveIngredient("   ");
    expect(calls).toHaveLength(0);
    expect(envelope.data).toBeNull();
    expect(envelope.error).toBe("Enter a drug name");
  });

  it("returns an error envelope (not a throw) when approximateTerm fails with HTTP 500", async () => {
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("approximateTerm.json"), status: 500, body: { error: "upstream" } },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await resolveIngredient("metformin");
    expect(envelope.data).toEqual({ query: "metformin", ingredient: null, candidates: [] });
    expect(envelope.status).toBe(500);
    expect(envelope.error).toContain("HTTP 500");
  });

  it("returns a partial error envelope when the related lookup fails", async () => {
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("approximateTerm.json?term=Eliquis"), body: approximateEliquis },
      { match: (url) => url.includes("/properties.json"), body: propertiesEliquis },
      { match: (url) => url.includes("/allrelated.json"), status: 503, body: { error: "down" } },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await resolveIngredient("Eliquis");
    expect(envelope.error).toContain("HTTP 503");
    expect(envelope.url).toBe(approximateTermUrl("Eliquis"));
    expect(envelope.urls?.at(-1)).toContain("/rxcui/1364436/allrelated.json");
    expect(envelope.data?.ingredient).toBeNull();
    expect(envelope.data?.candidates).toHaveLength(4);
  });

  it("keeps the typed-name query URL when the properties lookup fails", async () => {
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("approximateTerm.json?term=metformin"), body: approximateMetformin },
      { match: (url) => url.includes("/properties.json"), status: 502, body: { error: "bad gateway" } },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await resolveIngredient("metformin");
    expect(envelope.error).toContain("HTTP 502");
    expect(envelope.status).toBe(502);
    expect(envelope.url).toBe(approximateTermUrl("metformin"));
    expect(envelope.urls).toEqual([
      approximateTermUrl("metformin"),
      "https://rxnav.nlm.nih.gov/REST/rxcui/6809/properties.json",
    ]);
    expect(envelope.data?.ingredient).toBeNull();
    expect(envelope.data?.candidates).toHaveLength(1);
  });

  it("dedupes candidates by RxCUI and prefers a named source entry", () => {
    const candidates = normaliseCandidates([
      { rxcui: "6809", source: "GS" },
      { rxcui: "6809", name: "METFORMIN", source: "VANDF", rank: "1", score: "11.2" },
      { rxcui: "6809", name: "metformin", source: "RXNORM" },
      { name: "missing rxcui" },
    ]);
    expect(candidates).toEqual([{ name: "METFORMIN", rxcui: "6809", score: 11.2, rank: 1 }]);
  });
});
