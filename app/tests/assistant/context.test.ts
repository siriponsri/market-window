import { describe, expect, it } from "vitest";
import {
  MAX_CONTEXT_CHARS,
  buildAssistantContext,
  formatFactsForPrompt,
  type AssistantDossier,
} from "../../src/lib/assistant/context.ts";
import type { Envelope, OrangeBookData, ScmdData, TrialsData } from "../../src/lib/live/index.ts";

const orangeEnv: Envelope<OrangeBookData> = {
  data: {
    query: "metformin",
    total: 2,
    lastUpdated: "2026-12-18",
    results: [
      {
        approvalDate: "1994-12-29",
        productNumber: "001",
        products: [
          {
            productNumber: "001",
            applicationNumber: "020357",
            applicationType: "N",
            sponsorName: "EXAMPLE BRAND CO",
            brandName: "GLUCOPHAGE",
            activeIngredients: [{ name: "METFORMIN HYDROCHLORIDE", strength: "500 mg" }],
            dosageForm: "TABLET",
            route: "ORAL",
            marketingStatus: "Prescription",
            referenceListedDrug: true,
            referenceStandard: true,
            teCodes: [],
          },
        ],
        patents: [
          {
            patentNumber: "1111111",
            expirationDate: "2031-08-24",
            submissionDate: "2010-01-01",
            drugSubstanceFlag: true,
            drugProductFlag: false,
            useCode: "U-1200",
          },
        ],
        exclusivities: [{ code: "NPP", expirationDate: "2027-01-01" }],
      },
      {
        approvalDate: "2020-09-11",
        productNumber: "001",
        products: [
          {
            productNumber: "001",
            applicationNumber: "210128",
            applicationType: "A",
            sponsorName: "MYLAN PHARMACEUTICALS INC",
            brandName: "METFORMIN HYDROCHLORIDE",
            activeIngredients: [{ name: "METFORMIN HYDROCHLORIDE", strength: "500 mg" }],
            dosageForm: "TABLET",
            route: "ORAL",
            marketingStatus: "Prescription",
            referenceListedDrug: false,
            referenceStandard: false,
            teCodes: ["AB"],
          },
        ],
        patents: [],
        exclusivities: [],
      },
    ],
  },
  source: "openFDA Orange Book",
  url: "https://api.fda.gov/drug/drugsfda.json?search=openfda.generic_name:metformin",
  fetchedAt: "2026-12-20T10:00:00.000Z",
};

const trialsEnv: Envelope<TrialsData> = {
  data: {
    query: "metformin",
    total: 1,
    nextPageToken: null,
    studies: [
      {
        nctId: "NCT09999999",
        title: "A recruiting study of metformin",
        status: "RECRUITING",
        phases: ["PHASE3"],
        sponsor: "Example Sponsor",
        startDate: "2026-01-15",
        completionDate: null,
        lastUpdatePostDate: "2026-12-01",
        url: "https://clinicaltrials.gov/study/NCT09999999",
      },
    ],
  },
  source: "ClinicalTrials.gov",
  url: "https://clinicaltrials.gov/api/v2/studies?query.term=metformin",
  fetchedAt: "2026-12-20T10:00:01.000Z",
};

const scmdEnv: Envelope<ScmdData> = {
  data: {
    query: "metformin",
    latestPeriod: "2026-10",
    isProvisional: true,
    months: ["2026-08", "2026-09", "2026-10"],
    provisionalMonths: ["2026-10"],
    vmps: [
      {
        snomedCode: "123456",
        name: "Metformin 500mg tablets",
        unitName: "tablets",
        totalQuantity: 300,
        series: [
          { period: "2026-08", value: 90 },
          { period: "2026-09", value: 100 },
          { period: "2026-10", value: 110 },
        ],
      },
    ],
  },
  source: "NHS England SCMD (NHSBSA)",
  url: "https://opendata.nhsbsa.net/datastore_search_sql?sql=select",
  fetchedAt: "2026-12-20T10:00:02.000Z",
};

const dossier: AssistantDossier = {
  ingredient: "metformin",
  typed: "metformin",
  orange: orangeEnv,
  trials: trialsEnv,
  scmd: scmdEnv,
};

describe("buildAssistantContext", () => {
  it("builds numbered facts with source, url and fetch time", () => {
    const context = buildAssistantContext(dossier);
    expect(context.facts.length).toBeGreaterThan(5);
    expect(context.truncated).toBe(false);
    expect(context.droppedCount).toBe(0);
    expect(context.facts.map((fact) => fact.id)).toEqual(context.facts.map((_, index) => `F${index + 1}`));

    for (const fact of context.facts) {
      expect(fact.source.length).toBeGreaterThan(0);
      expect(fact.url.length).toBeGreaterThan(0);
      expect(fact.fetchedAt.length).toBeGreaterThan(0);
      expect(fact.text.length).toBeGreaterThan(0);
    }

    const factText = context.facts.map((fact) => fact.text).join("\n");
    expect(factText).toContain("GLUCOPHAGE");
    expect(factText).toContain("NDA 020357");
    expect(factText).toContain("MYLAN PHARMACEUTICALS INC");
    expect(factText).toContain("Patent 1111111, expiry 2031-08-24");
    expect(factText).toContain("Exclusivity code NPP");
    expect(factText).toContain("NCT09999999");
    expect(factText).toContain("Metformin 500mg tablets");
  });

  it("keeps each fact tied to its envelope source and official url", () => {
    const context = buildAssistantContext(dossier);
    const orangeFacts = context.facts.filter((fact) => fact.source === orangeEnv.source);
    expect(orangeFacts.length).toBeGreaterThan(0);
    for (const fact of orangeFacts) {
      expect(fact.url).toBe(orangeEnv.url);
      expect(fact.fetchedAt).toBe(orangeEnv.fetchedAt);
    }
    const trialFacts = context.facts.filter((fact) => fact.source === trialsEnv.source);
    expect(trialFacts.some((fact) => fact.url === "https://clinicaltrials.gov/study/NCT09999999")).toBe(true);
  });

  it("records a failed envelope as a fact in plain language", () => {
    const context = buildAssistantContext({
      ingredient: "metformin",
      orange: { data: null, source: "openFDA Orange Book", url: orangeEnv.url, fetchedAt: orangeEnv.fetchedAt, error: "HTTP 500" },
    });
    expect(context.facts).toHaveLength(1);
    expect(context.facts[0].text).toContain("Orange Book fetch failed: HTTP 500");
  });

  it("returns no facts for an empty dossier", () => {
    const context = buildAssistantContext({ ingredient: "metformin" });
    expect(context.facts).toEqual([]);
    expect(context.truncated).toBe(false);
    expect(formatFactsForPrompt(context.facts)).toBe("(no facts were supplied)");
  });

  it("caps fact text at 12k characters and states the truncation", () => {
    const studies = Array.from({ length: 400 }, (_, index) => ({
      nctId: `NCT${String(10000000 + index)}`,
      title: `Long trial title number ${index} ${"x".repeat(1500)}`,
      status: "RECRUITING",
      phases: ["PHASE3"],
      sponsor: "Example Sponsor",
      startDate: "2026-01-15",
      completionDate: null,
      lastUpdatePostDate: "2026-12-01",
      url: `https://clinicaltrials.gov/study/NCT${String(10000000 + index)}`,
    }));
    const big: Envelope<TrialsData> = {
      ...trialsEnv,
      data: { query: "metformin", total: studies.length, nextPageToken: null, studies },
    };
    const context = buildAssistantContext({ ingredient: "metformin", trials: big });
    expect(context.maxChars).toBe(MAX_CONTEXT_CHARS);
    expect(context.truncated).toBe(true);
    expect(context.usedChars).toBeLessThanOrEqual(MAX_CONTEXT_CHARS);
    expect(context.droppedCount).toBeGreaterThan(0);
    const totalChars = context.facts.reduce((sum, fact) => sum + fact.text.length, 0);
    expect(totalChars).toBeLessThanOrEqual(MAX_CONTEXT_CHARS);
    expect(context.facts[context.facts.length - 1].text.endsWith("[truncated]")).toBe(true);
  });
});
