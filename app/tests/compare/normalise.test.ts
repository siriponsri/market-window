import { describe, expect, it } from "vitest";
import {
  approvedAndaSponsors,
  classifyCompany,
  classifyExpiry,
  classifyPatent,
  classifyTrial,
} from "../../src/lib/compare/checker.ts";
import {
  containsIngredient,
  normaliseHolderName,
  normaliseIngredientName,
  normalisePatentNumber,
} from "../../src/lib/compare/normalise.ts";
import type { DrugsFdaData, OrangeBookData, OrangeBookRecord } from "../../src/lib/live/types.ts";
import type { NctLookupData } from "../../src/lib/compare/official.ts";
import trialsCompleted from "./fixtures/clinicaltrials-completed.json";
import trialsOther from "./fixtures/clinicaltrials-other-ingredient.json";
import trialsRecruiting from "./fixtures/clinicaltrials-recruiting.json";

function orangeData(results: OrangeBookRecord[]): OrangeBookData {
  return { query: "metformin", total: results.length, results, lastUpdated: "2026-12-18" };
}

const drugsFdaData: DrugsFdaData = {
  query: "metformin",
  total: 3,
  lastUpdated: "2026-12-18",
  results: [
    {
      applicationNumber: "ANDA204591",
      sponsorName: "TEVA PHARMS USA INC",
      approvalDate: "2015-09-29",
      submissions: [
        { type: "ORIG", number: "1", status: "AP", statusDate: "2015-09-29", reviewPriority: null, classCode: null },
      ],
      products: [],
    },
    {
      applicationNumber: "ANDA208454",
      sponsorName: "SUN PHARM INDS LTD",
      approvalDate: null,
      submissions: [
        { type: "ORIG", number: "1", status: "TA", statusDate: "2018-04-01", reviewPriority: null, classCode: null },
      ],
      products: [],
    },
    {
      applicationNumber: "NDA200000",
      sponsorName: "EXAMPLE PHARMA INC",
      approvalDate: "1995-01-01",
      submissions: [
        { type: "ORIG", number: "1", status: "AP", statusDate: "1995-01-01", reviewPriority: null, classCode: null },
      ],
      products: [],
    },
  ],
};

const orangePatentData = orangeData([
  {
    approvalDate: "2019-12-23",
    productNumber: "001",
    patents: [
      {
        patentNumber: "8617596",
        expirationDate: "2030-03-15",
        submissionDate: null,
        drugSubstanceFlag: true,
        drugProductFlag: false,
        useCode: null,
      },
    ],
    products: [
      {
        productNumber: "001",
        applicationNumber: "202155",
        applicationType: "N",
        sponsorName: "BRISTOL MYERS SQUIBB",
        brandName: "ELIQUIS",
        activeIngredients: [{ name: "APIXABAN", strength: "5MG" }],
        dosageForm: "TABLET",
        route: "ORAL",
        marketingStatus: "PRESCRIPTION",
        referenceListedDrug: true,
        referenceStandard: true,
        teCodes: [],
      },
    ],
    exclusivities: [],
  },
]);

const ingredientData = orangeData([
  {
    approvalDate: "1995-01-01",
    productNumber: "001",
    patents: [
      {
        patentNumber: "8617595",
        expirationDate: "2029-03-15",
        submissionDate: null,
        drugSubstanceFlag: true,
        drugProductFlag: true,
        useCode: "U-123",
      },
      {
        patentNumber: "8617598",
        expirationDate: "2030-12-31",
        submissionDate: null,
        drugSubstanceFlag: false,
        drugProductFlag: true,
        useCode: null,
      },
    ],
    products: [
      {
        productNumber: "001",
        applicationNumber: "200000",
        applicationType: "N",
        sponsorName: "EXAMPLE PHARMA INC",
        brandName: "METFORMIN HYDROCHLORIDE",
        activeIngredients: [{ name: "METFORMIN HYDROCHLORIDE", strength: "500MG" }],
        dosageForm: "TABLET",
        route: "ORAL",
        marketingStatus: "PRESCRIPTION",
        referenceListedDrug: true,
        referenceStandard: true,
        teCodes: [],
      },
    ],
    exclusivities: [],
  },
]);

describe("normalisation", () => {
  it("normalises patent numbers from US formats", () => {
    expect(normalisePatentNumber("US 8,617,595 B2")).toBe("8617595");
    expect(normalisePatentNumber("US8617595")).toBe("8617595");
    expect(normalisePatentNumber("US 08617595")).toBe("8617595");
    expect(normalisePatentNumber("8,617,595")).toBe("8617595");
  });

  it("normalises holder names with case, punctuation and trailing legal suffixes", () => {
    expect(normaliseHolderName("Teva Pharmaceuticals USA, Inc.")).toBe("teva pharmaceuticals usa");
    expect(normaliseHolderName("Fresenius Kabi USA, LLC")).toBe("fresenius kabi usa");
    expect(normaliseHolderName("Dr. Reddy's Laboratories Ltd.")).toBe("dr reddy s laboratories");
    expect(normaliseHolderName("Alembic Pharmaceuticals Limited")).toBe("alembic pharmaceuticals");
    expect(normaliseHolderName("Sun Pharma Pvt. Co.")).toBe("sun pharma");
    expect(normaliseHolderName("Cipla")).toBe("cipla");
  });

  it("normalises ingredient names and checks whole-token containment", () => {
    expect(normaliseIngredientName("  Metformin   Hydrochloride ")).toBe("metformin hydrochloride");
    expect(containsIngredient("Metformin Hydrochloride", "metformin")).toBe(true);
    expect(containsIngredient("Metformin/Glipizide", "metformin")).toBe(true);
    expect(containsIngredient("Metforminx", "metformin")).toBe(false);
    expect(containsIngredient("Insulin", "in")).toBe(false);
  });
});

describe("classification with recorded fixtures", () => {
  it("classifies a patent listed for this ingredient with its listed date", () => {
    expect(classifyPatent("US 8,617,595 B2", "metformin", ingredientData)).toEqual({
      status: "listed-this",
      listedDates: ["2029-03-15"],
      otherIngredients: [],
    });
    expect(classifyPatent("8617598", "metformin", ingredientData)).toEqual({
      status: "listed-this",
      listedDates: ["2030-12-31"],
      otherIngredients: [],
    });
  });

  it("classifies a patent listed for another ingredient from a patent-number lookup", () => {
    expect(classifyPatent("US 8,617,596", "metformin", orangePatentData)).toEqual({
      status: "listed-other",
      listedDates: [],
      otherIngredients: ["apixaban"],
    });
  });

  it("classifies a patent absent from the Orange Book as not found", () => {
    expect(classifyPatent("8,617,597", "metformin", ingredientData)).toEqual({
      status: "not-found",
      listedDates: [],
      otherIngredients: [],
    });
    expect(classifyPatent("8,617,597", "metformin", orangeData([]))).toEqual({
      status: "not-found",
      listedDates: [],
      otherIngredients: [],
    });
  });

  it("compares stated expiry exactly", () => {
    expect(classifyExpiry("2029-03-15", ["2029-03-15"])).toBe("exact");
    expect(classifyExpiry("2029-03-16", ["2029-03-15"])).toBe("different");
  });

  const lookupFrom = (
    raw: {
      protocolSection: {
        identificationModule: { nctId: string; briefTitle: string };
        statusModule: { overallStatus: string };
        armsInterventionsModule: { interventions: Array<{ name: string }> };
      };
    },
    nctId: string,
  ): NctLookupData => ({
    nctId,
    found: true,
    status: raw.protocolSection.statusModule.overallStatus,
    title: raw.protocolSection.identificationModule.briefTitle,
    interventions: raw.protocolSection.armsInterventionsModule.interventions.map((item) => item.name),
    url: `https://clinicaltrials.gov/study/${nctId}`,
  });

  it("classifies recruiting trials with this ingredient", () => {
    expect(classifyTrial(lookupFrom(trialsRecruiting, "NCT00000001"), "metformin")).toEqual({
      status: "recruiting-this",
      listsIngredient: true,
    });
  });

  it("classifies existing trials that are not recruiting or do not list this ingredient", () => {
    expect(classifyTrial(lookupFrom(trialsCompleted, "NCT00000002"), "metformin")).toEqual({
      status: "exists-other",
      listsIngredient: true,
    });
    expect(classifyTrial(lookupFrom(trialsOther, "NCT00000004"), "metformin")).toEqual({
      status: "exists-other",
      listsIngredient: false,
    });
  });

  it("classifies a missing trial as not found", () => {
    const missing: NctLookupData = {
      nctId: "NCT00000003",
      found: false,
      status: "",
      title: "",
      interventions: [],
      url: "https://clinicaltrials.gov/study/NCT00000003",
    };
    expect(classifyTrial(missing, "metformin")).toEqual({ status: "not-found", listsIngredient: false });
  });

  it("collects approved ANDA sponsors from Drugs@FDA, excluding NDA and unapproved ANDAs", () => {
    const sponsors = approvedAndaSponsors(drugsFdaData);
    expect(sponsors).toEqual([{ raw: "TEVA PHARMS USA INC", normalised: "teva pharms usa" }]);
  });

  it("matches company names after normalisation only against approved ANDA sponsors", () => {
    const sponsors = approvedAndaSponsors(drugsFdaData);
    expect(classifyCompany("TEVA PHARMS USA, Inc.", sponsors)).toEqual({
      matched: true,
      matchedSponsors: ["TEVA PHARMS USA INC"],
    });
    expect(classifyCompany("Sun Pharm Inds Ltd", sponsors)).toEqual({ matched: false, matchedSponsors: [] });
    expect(classifyCompany("Not A Real Holder LLC", sponsors)).toEqual({ matched: false, matchedSponsors: [] });
  });
});
