import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runAnswerCheck } from "../../src/lib/compare/checker.ts";
import { configureFetcher, resetFetcher } from "../../src/lib/live/fetcher.ts";
import { makeFetch } from "../live/test-utils.ts";
import drugsfdaMetformin from "./fixtures/drugsfda-metformin.json";
import clinicalTrialsCompleted from "./fixtures/clinicaltrials-completed.json";
import clinicalTrialsRecruiting from "./fixtures/clinicaltrials-recruiting.json";
import orangeNotFound from "./fixtures/orangebook-not-found.json";
import orangeMetformin from "./fixtures/orangebook-metformin.json";
import orangePatent8617596 from "./fixtures/orangebook-patent-8617596.json";

const FIXED_NOW = new Date("2026-12-20T10:00:00.000Z");

function searchOf(url: string): string {
  try {
    return new URL(url).searchParams.get("search") ?? "";
  } catch {
    return "";
  }
}

function pathOf(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return "";
  }
}

const SAMPLE_ANSWER = [
  "Patents: US 8,617,595 B2 (expires 2029-03-15); US 8,617,596 (expires March 15, 2030); US 8,617,597; US 8,617,598 (expires 2031-01-01).",
  "Trials: NCT00000001, NCT00000002, NCT00000003.",
  "ANDA holders: TEVA PHARMS USA, Inc.; Not A Real Holder LLC",
].join("\n");

function fullRoutes() {
  return [
    {
      match: (url: string) =>
        url.includes("/orangebook.json") &&
        searchOf(url).includes("patents.patent_number") &&
        searchOf(url).includes("8617596"),
      body: orangePatent8617596,
    },
    {
      match: (url: string) => url.includes("/orangebook.json") && searchOf(url).includes("patents.patent_number"),
      status: 404,
      body: orangeNotFound,
    },
    {
      match: (url: string) => url.includes("/orangebook.json") && searchOf(url).includes("products.active_ingredients.name"),
      body: orangeMetformin,
    },
    { match: (url: string) => url.includes("/drugsfda.json"), body: drugsfdaMetformin },
    { match: (url: string) => pathOf(url).endsWith("/studies/NCT00000001"), body: clinicalTrialsRecruiting },
    { match: (url: string) => pathOf(url).endsWith("/studies/NCT00000002"), body: clinicalTrialsCompleted },
    {
      match: (url: string) => url.includes("/api/v2/studies/"),
      status: 404,
      body: { error: "not found" },
    },
  ];
}

describe("runAnswerCheck against recorded fixtures", () => {
  beforeEach(() => {
    resetFetcher();
    configureFetcher({ now: () => FIXED_NOW, sleep: async () => {} });
  });

  afterEach(() => {
    resetFetcher();
  });

  it("classifies each extracted claim class and records official links and fetch times", async () => {
    const { fetchImpl, calls } = makeFetch(fullRoutes());
    configureFetcher({ fetchImpl });

    const report = await runAnswerCheck("metformin", SAMPLE_ANSWER);
    expect(report.notices).toEqual([]);
    expect(report.rows).toHaveLength(11);

    const rows = new Map(report.rows.map((row) => [row.id, row]));

    const listed = rows.get("patent-8617595");
    expect(listed).toMatchObject({
      kind: "patent",
      status: "listed-this",
      patentNumber: "8617595",
      listedDates: ["2029-03-15"],
      fetchedAt: FIXED_NOW.toISOString(),
    });
    expect(listed?.linkUrl).toContain("api.fda.gov/drug/orangebook.json");
    expect(listed?.linkUrl).toContain("products.active_ingredients.name");

    expect(rows.get("expiry-8617595")).toMatchObject({
      kind: "expiry",
      status: "exact",
      statedDate: "2029-03-15",
      listedDates: ["2029-03-15"],
    });

    const other = rows.get("patent-8617596");
    expect(other).toMatchObject({
      kind: "patent",
      status: "listed-other",
      otherIngredients: ["apixaban"],
      fetchedAt: FIXED_NOW.toISOString(),
    });
    expect(other?.linkUrl).toContain("api.fda.gov/drug/orangebook.json");
    expect(other?.linkUrl).toContain("8617596");
    expect(rows.has("expiry-8617596")).toBe(false);

    const missing = rows.get("patent-8617597");
    expect(missing).toMatchObject({ kind: "patent", status: "not-found" });
    expect(missing?.linkUrl).toContain("8617597");

    expect(rows.get("patent-8617598")).toMatchObject({ kind: "patent", status: "listed-this" });
    expect(rows.get("expiry-8617598")).toMatchObject({
      kind: "expiry",
      status: "different",
      statedDate: "2031-01-01",
      listedDates: ["2030-12-31"],
    });

    expect(rows.get("trial-NCT00000001")).toMatchObject({
      kind: "trial",
      status: "recruiting-this",
      trialStatus: "RECRUITING",
      listsIngredient: true,
      linkUrl: "https://clinicaltrials.gov/study/NCT00000001",
    });
    expect(rows.get("trial-NCT00000002")).toMatchObject({
      kind: "trial",
      status: "exists-other",
      trialStatus: "COMPLETED",
      listsIngredient: true,
      linkUrl: "https://clinicaltrials.gov/study/NCT00000002",
    });
    const missingTrial = rows.get("trial-NCT00000003");
    expect(missingTrial).toMatchObject({ kind: "trial", status: "not-found" });
    expect(missingTrial?.linkUrl).toContain("api/v2/studies/NCT00000003");

    expect(rows.get("company-teva pharms usa")).toMatchObject({
      kind: "company",
      status: "matched",
      rawName: "TEVA PHARMS USA, Inc.",
      matchedSponsors: ["TEVA PHARMS USA INC"],
      sponsorCount: 1,
    });
    expect(rows.get("company-not a real holder")).toMatchObject({
      kind: "company",
      status: "not-matched",
      sponsorCount: 1,
    });
    expect(rows.get("company-teva pharms usa")?.linkUrl).toContain("drugsfda.json");
    expect(rows.get("company-teva pharms usa")?.fetchedAt).toBe(FIXED_NOW.toISOString());

    // No model call or unexpected endpoint; only official records were fetched.
    expect(calls.every((url) => /api\.fda\.gov|clinicaltrials\.gov/.test(url))).toBe(true);
  });

  it("surfaces 429 rate limits as error notices with retry-after and error rows", async () => {
    const { fetchImpl } = makeFetch([
      {
        match: (url: string) => url.includes("api.fda.gov"),
        status: 429,
        headers: { "retry-after": "30" },
        body: { error: { code: "TOO_MANY_REQUESTS", message: "Rate limit exceeded" } },
      },
      { match: (url: string) => pathOf(url).endsWith("/studies/NCT00000001"), body: clinicalTrialsRecruiting },
    ]);
    configureFetcher({ fetchImpl });

    const report = await runAnswerCheck("metformin", "US 8,617,595. NCT00000001.\nANDA holders: Teva.");
    expect(report.rows).toHaveLength(3);
    const errorNotices = report.notices.filter((notice) => notice.kind === "error");
    expect(errorNotices).toHaveLength(2);
    for (const notice of errorNotices) {
      expect(notice.kind).toBe("error");
      if (notice.kind === "error") {
        expect(notice.env.status).toBe(429);
        expect(notice.env.retryAfterSeconds).toBe(30);
      }
    }
    expect(report.rows.find((row) => row.kind === "patent")?.status).toBe("error");
    expect(report.rows.find((row) => row.kind === "company")?.status).toBe("error");
    expect(report.rows.find((row) => row.kind === "trial")?.status).toBe("recruiting-this");
  });

  it("surfaces truncation notices when an ingredient response is only the first page", async () => {
    const truncated = {
      ...orangeMetformin,
      meta: { ...orangeMetformin.meta, results: { ...orangeMetformin.meta.results, total: 5 } },
    };
    const { fetchImpl } = makeFetch([
      { match: (url: string) => url.includes("/orangebook.json"), body: truncated },
    ]);
    configureFetcher({ fetchImpl });

    const report = await runAnswerCheck("metformin", "US 8,617,595.");
    expect(report.rows).toHaveLength(1);
    expect(report.rows[0]).toMatchObject({ kind: "patent", status: "listed-this" });
    expect(report.notices).toContainEqual(
      expect.objectContaining({ kind: "truncated", shown: 2, total: 5 }),
    );
  });

  it("does not treat an unlabelled company mention as a company claim", async () => {
    const { fetchImpl, calls } = makeFetch(fullRoutes());
    configureFetcher({ fetchImpl });

    const report = await runAnswerCheck("metformin", "Teva makes the generic. NCT00000001.");
    expect(report.extraction.companies).toEqual([]);
    expect(report.extraction.companiesSource).toBe("none");
    expect(report.rows.map((row) => row.kind)).toEqual(["trial"]);
    expect(calls.some((url) => url.includes("drugsfda.json"))).toBe(false);
  });
});
