import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { configureFetcher, resetFetcher } from "../src/lib/live/fetcher";
import type { OrangeBookData, ScmdVmp, TrialRecord, TrialsData } from "../src/lib/live/types";
import {
  forecastForVmp,
  formatFetchTime,
  formatPeriod,
  formatTrialDate,
  humaniseCode,
  newestFetch,
  nextPatentExpiry,
  resolveIngredientChoices,
  summariseOrangeBook,
  summariseTrials,
  trialPhaseKey,
  trialStatusKey,
} from "../src/lib/liveDossier";
import { liveHash, parseHash } from "../src/lib/state.svelte";
import orangeApixaban from "./live/fixtures/openfda-orangebook-apixaban.json";
import orangeEliquis from "./live/fixtures/openfda-orangebook-eliquis.json";
import orangeNone from "./live/fixtures/openfda-orangebook-none.json";
import trialsApixaban from "./live/fixtures/trials-apixaban.json";
import approximateMetformin from "./live/fixtures/rxnav-approximate-metformin.json";
import approximateEliquis from "./live/fixtures/rxnav-approximate-eliquis.json";
import propertiesMetformin from "./live/fixtures/rxnav-properties-metformin.json";
import propertiesEliquis from "./live/fixtures/rxnav-properties-eliquis.json";
import allRelatedEliquis from "./live/fixtures/rxnav-allrelated-eliquis.json";
import { jsonResponse, makeFetch } from "./live/test-utils";

function fdaDate(value: unknown): string | null {
  return typeof value === "string" && /^\d{8}$/.test(value)
    ? `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`
    : null;
}

/** Minimal raw openFDA Orange Book -> normalised shape, mirroring the LIVE-1 adapter. */
function normaliseOrange(raw: any): OrangeBookData {
  const results = (raw.results ?? []).map((record: any) => ({
    approvalDate: fdaDate(record.approval_date),
    productNumber: record.product_number ?? "",
    products: (record.products ?? []).map((product: any) => ({
      productNumber: product.product_number ?? "",
      applicationNumber: product.application_number ?? "",
      applicationType: product.application_type ?? "",
      sponsorName: product.application_full_name || product.application_name || "",
      brandName: product.brand_name ?? "",
      activeIngredients: (product.active_ingredients ?? []).map((item: any) => ({
        name: item.name ?? "",
        strength: item.strength ?? "",
      })),
      dosageForm: product.dosage_form ?? "",
      route: product.route ?? "",
      marketingStatus: product.marketing_status ?? "",
      referenceListedDrug: product.reference_listed_drug === true,
      referenceStandard: product.reference_standard === true,
      teCodes: Array.isArray(product.therapeutic_equivalence_codes) ? product.therapeutic_equivalence_codes : [],
    })),
    patents: (record.patents ?? []).map((patent: any) => ({
      patentNumber: patent.patent_number ?? "",
      expirationDate: fdaDate(patent.expiration_date),
      submissionDate: fdaDate(patent.patent_submission_date),
      drugSubstanceFlag: patent.drug_substance_flag === true,
      drugProductFlag: patent.drug_product_flag === true,
      useCode: typeof patent.patent_use_code === "string" ? patent.patent_use_code : null,
    })),
    exclusivities: (record.exclusivity ?? []).map((item: any) => ({
      code: item.exclusivity_code ?? "",
      expirationDate: fdaDate(item.exclusivity_expiration_date),
    })),
  }));
  return {
    query: "apixaban",
    total: raw.meta?.results?.total ?? results.length,
    results,
    lastUpdated: raw.meta?.last_updated ?? null,
  };
}

function normaliseTrials(raw: any): TrialsData {
  const studies: TrialRecord[] = (raw.studies ?? []).map((entry: any) => {
    const section = entry.protocolSection;
    const nctId = section.identificationModule.nctId;
    return {
      nctId,
      title: section.identificationModule.briefTitle ?? "",
      status: section.statusModule?.overallStatus ?? "",
      phases: section.designModule?.phases ?? [],
      sponsor: section.sponsorCollaboratorsModule?.leadSponsor?.name ?? null,
      startDate: section.statusModule?.startDateStruct?.date ?? null,
      completionDate: section.statusModule?.completionDateStruct?.date ?? null,
      lastUpdatePostDate: section.statusModule?.lastUpdatePostDateStruct?.date ?? null,
      url: `https://clinicaltrials.gov/study/${nctId}`,
    };
  });
  return {
    query: "apixaban",
    studies,
    total: raw.totalCount ?? studies.length,
    nextPageToken: raw.nextPageToken ?? null,
  };
}

describe("live mode route", () => {
  it("parses the ingredient and typed name and round-trips liveHash", () => {
    const hash = liveHash("apixaban", "Eliquis");
    expect(hash).toBe("#/live/apixaban?typed=Eliquis");
    expect(parseHash(hash)).toEqual({ name: "live", ingredient: "apixaban", typed: "Eliquis" });
    expect(parseHash("#/live/apixaban")).toEqual({ name: "live", ingredient: "apixaban", typed: "" });
    expect(parseHash(liveHash("metformin", "metformin"))).toMatchObject({
      name: "live",
      ingredient: "metformin",
      typed: "metformin",
    });
  });
});

describe("live Orange Book roll-up", () => {
  it("lists ANDA holders with dates and strengths and counts approved holders", () => {
    const summary = summariseOrangeBook(normaliseOrange(orangeApixaban));
    expect(summary.rld).toBeNull();
    expect(summary.andaHolders).toHaveLength(2);
    expect(summary.approvedAndaHolderCount).toBe(2);
    expect(summary.andaHolders[0]).toMatchObject({
      application: "ANDA 209898",
      sponsorName: "REGCON HOLDINGS LLC",
      approvalDate: "2020-09-11",
      strengths: ["2.5MG"],
    });
    expect(summary.andaHolders[1]).toMatchObject({
      application: "ANDA 210128",
      sponsorName: "MYLAN PHARMACEUTICALS INC",
      approvalDate: "2019-12-23",
      strengths: ["2.5MG", "5MG"],
    });
    expect(summary.patents).toEqual([]);
    expect(summary.earliestExpiry).toBeNull();
  });

  it("finds the reference listed drug, merges patents and use codes, and builds the expiry timeline", () => {
    const summary = summariseOrangeBook(normaliseOrange(orangeEliquis));
    expect(summary.rld).toMatchObject({
      brandName: "ELIQUIS",
      application: "NDA 202155",
      applicationNumber: "202155",
      sponsorName: "BRISTOL MYERS SQUIBB CO PHARMACEUTICAL RESEARCH INSTITUTE",
    });
    expect(summary.rld?.strengths).toEqual(["0.5MG", "2.5MG", "5MG"]);
    expect(summary.patents).toHaveLength(4);
    const patent = summary.patents.find((row) => row.patentNumber === "6967208");
    expect(patent).toMatchObject({
      expirationDate: "2026-11-21",
      drugSubstance: true,
      drugProduct: true,
    });
    expect(patent?.useCodes).toEqual(["U-1200", "U-1729", "U-4179"]);
    expect(summary.earliestExpiry).toBe("2026-11-21");
    expect(summary.latestExpiry).toBe("2031-08-24");
    expect(summary.exclusivities).toHaveLength(3);
    expect(summary.timeline.map((entry) => entry.date)).toEqual([
      "2026-11-21",
      "2027-05-21",
      "2028-04-17",
      "2028-04-17",
      "2028-10-17",
      "2031-02-24",
      "2031-08-24",
    ]);
    expect(summary.timeline.map((entry) => entry.kind)).toEqual([
      "patent",
      "patent",
      "exclusivity",
      "exclusivity",
      "exclusivity",
      "patent",
      "patent",
    ]);
  });

  it("picks the next expiry that is not already past", () => {
    const { patents } = summariseOrangeBook(normaliseOrange(orangeEliquis));
    expect(nextPatentExpiry(patents, "2026-11-21")).toBe("2026-11-21");
    expect(nextPatentExpiry(patents, "2026-12-22")).toBe("2027-05-21");
    expect(nextPatentExpiry(patents, "2032-01-01")).toBeNull();
  });

  it("is empty when the Orange Book has no match", () => {
    const none = summariseOrangeBook({
      query: "zzzz",
      total: 0,
      results: [],
      lastUpdated: null,
    });
    expect(none).toMatchObject({ total: 0, returned: 0, rld: null, andaHolders: [], patents: [], exclusivities: [] });
    expect(none.earliestExpiry).toBeNull();
  });
});

describe("live trials roll-up", () => {
  it("counts recruiting trials, puts them first and orders the rest by last update", () => {
    const data = normaliseTrials(structuredClone(trialsApixaban));
    const first = data.studies[0];
    const studies = [
      ...data.studies,
      { ...structuredClone(first), nctId: "NCT99999999", status: "RECRUITING", lastUpdatePostDate: "2020-01-01" },
    ];
    const summary = summariseTrials({ ...data, studies, total: studies.length });
    expect(summary.recruitingCount).toBe(1);
    expect(summary.trials[0].nctId).toBe("NCT99999999");
    expect(summary.trials).toHaveLength(6);
    expect(summary.total).toBe(6);
  });

  it("uses the registry recruiting count when only one page is loaded, and never the page count", () => {
    const data = normaliseTrials(structuredClone(trialsApixaban));
    expect(summariseTrials({ ...data, total: 3166, recruitingTotal: 169 }).recruitingCount).toBe(169);
    expect(summariseTrials({ ...data, total: 3166, recruitingTotal: null }).recruitingCount).toBeNull();
  });

  it("maps status and phase codes to bilingual keys and humanises the rest", () => {
    expect(trialStatusKey("RECRUITING")).toBe("liveStatusRecruiting");
    expect(trialStatusKey("ACTIVE_NOT_RECRUITING")).toBe("liveStatusActiveNotRecruiting");
    expect(trialStatusKey("SOMETHING_NEW")).toBeNull();
    expect(trialPhaseKey("EARLY_PHASE1")).toBe("livePhaseEarly1");
    expect(trialPhaseKey("PHASE3")).toBe("livePhase3");
    expect(trialPhaseKey("NA")).toBe("livePhaseNA");
    expect(humaniseCode("ACTIVE_NOT_RECRUITING")).toBe("Active not recruiting");
  });
});

describe("live forecast and formatting", () => {
  const series = Array.from({ length: 24 }, (_, index) => ({
    period: `${2024 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`,
    value: 1000 + index * 25,
  }));
  const vmp: ScmdVmp = {
    snomedCode: "1",
    name: "Example 500mg tablets",
    unitName: "TABLET",
    series,
    totalQuantity: series.reduce((sum, point) => sum + point.value, 0),
  };

  it("fits a damped ETS forecast with an 80% band and reporting lag", () => {
    const result = forecastForVmp(vmp, "2026-12-20T10:00:00.000Z");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.forecast.points).toHaveLength(12);
    expect(result.forecast.lastPeriod).toBe("2025-12");
    expect(result.forecast.reportingLagMonths).toBe(12);
    expect(result.forecast.points[0].upper80).toBeGreaterThan(result.forecast.points[0].lower80);
  });

  it("reports a short series and a negative lag instead of throwing", () => {
    const tooShort = forecastForVmp({ ...vmp, series: series.slice(0, 1) }, "2026-12-20T10:00:00.000Z");
    expect(tooShort).toEqual({ ok: false, reason: "short" });
    // Last period is after the as-of month: caught and returned as an error value.
    const future = forecastForVmp(vmp, "2024-06-01T00:00:00.000Z");
    expect(future.ok).toBe(false);
  });

  it("finds the newest fetch time", () => {
    expect(
      newestFetch([
        { data: null, source: "a", url: "u", fetchedAt: "2026-12-20T10:00:00.000Z" },
        null,
        { data: null, source: "b", url: "u", fetchedAt: "2026-12-20T10:05:00.000Z" },
      ]),
    ).toBe("2026-12-20T10:05:00.000Z");
    expect(newestFetch([null])).toBeNull();
  });

  it("formats fetch times, months and trial dates in English and Thai", () => {
    expect(formatFetchTime("2026-12-20T10:05:00.000Z", "en", "UTC")).toContain("20 Dec 2026");
    expect(formatFetchTime("2026-12-20T10:05:00.000Z", "en", "UTC")).toContain("10:05");
    expect(formatFetchTime("2026-12-20T10:05:00.000Z", "th", "UTC")).toContain("2569");
    expect(formatFetchTime("not-a-date", "en")).toBe("");
    expect(formatPeriod("2026-10", "en")).toBe("Oct 2026");
    expect(formatPeriod("2026-10", "th")).toBe("ต.ค. 2569");
    expect(formatTrialDate("2022-03-01", "en")).toBe("1 Mar 2022");
    expect(formatTrialDate("2026-02", "en")).toBe("Feb 2026");
    expect(formatTrialDate("2014-12", "en")).toBe("Dec 2014");
    expect(formatTrialDate(null, "en")).toBe("");
  });
});

describe("live search ingredient choices", () => {
  beforeEach(() => {
    resetFetcher();
    configureFetcher({ now: () => new Date("2026-12-20T10:00:00.000Z"), sleep: async () => {} });
  });
  afterEach(() => {
    resetFetcher();
  });

  it("returns one ingredient for a single RxNav candidate without extra lookups", async () => {
    const { calls, fetchImpl } = makeFetch([
      { match: (url) => url.includes("approximateTerm.json?term=metformin"), body: approximateMetformin },
      { match: (url) => url.includes("/rxcui/6809/properties.json"), body: propertiesMetformin },
    ]);
    configureFetcher({ fetchImpl });
    const result = await resolveIngredientChoices("metformin");
    expect(result.envelope.error).toBeUndefined();
    expect(result.ingredients).toEqual([{ name: "metformin", rxcui: "6809", tty: "IN" }]);
    expect(calls).toHaveLength(2);
  });

  it("resolves a brand name candidate to its ingredient and dedupes", async () => {
    const brandProps = (rxcui: string) =>
      rxcui === "1364436"
        ? propertiesEliquis
        : { properties: { ...(propertiesEliquis as { properties: Record<string, unknown> }).properties, rxcui, name: `Brand ${rxcui}` } };
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("approximateTerm.json?term=Eliquis"), body: approximateEliquis },
      { match: (url) => url.includes("/properties.json"), body: null },
    ]);
    // Route by rxcui so each candidate gets its own properties body.
    configureFetcher({
      fetchImpl: async (input) => {
        const props = /\/rxcui\/(\w+)\/properties\.json/.exec(input);
        if (props) return jsonResponse(brandProps(props[1]));
        if (/\/rxcui\/\w+\/allrelated\.json/.test(input)) return jsonResponse(allRelatedEliquis);
        return fetchImpl(input);
      },
    });
    const result = await resolveIngredientChoices("Eliquis");
    expect(result.ingredients).toEqual([{ name: "apixaban", rxcui: "1364430", tty: "IN" }]);
  });

  it("returns several ingredients as a short pick list source", async () => {
    const combined = {
      approximateGroup: {
        inputTerm: "dual",
        candidate: [
          { rxcui: "6809", rank: "1", score: "10", name: "metformin", source: "RXNORM" },
          { rxcui: "1364436", rank: "2", score: "9", name: "Eliquis", source: "RXNORM" },
        ],
      },
    };
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("approximateTerm.json?term=dual"), body: combined },
      { match: (url) => url.includes("/rxcui/6809/properties.json"), body: propertiesMetformin },
      { match: (url) => url.includes("/rxcui/1364436/properties.json"), body: propertiesEliquis },
      { match: (url) => url.includes("/rxcui/1364436/allrelated.json"), body: allRelatedEliquis },
    ]);
    configureFetcher({ fetchImpl });
    const result = await resolveIngredientChoices("dual");
    expect(result.ingredients).toEqual([
      { name: "metformin", rxcui: "6809", tty: "IN" },
      { name: "apixaban", rxcui: "1364430", tty: "IN" },
    ]);
  });

  it("returns no ingredients for an unknown name", async () => {
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("approximateTerm.json"), body: { approximateGroup: { inputTerm: null } } },
    ]);
    configureFetcher({ fetchImpl });
    const result = await resolveIngredientChoices("zzzznotadrug");
    expect(result.envelope.error).toBeUndefined();
    expect(result.ingredients).toEqual([]);
  });
});
