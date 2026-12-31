import { describe, expect, it } from "vitest";
import { sourceLabel, sourceName } from "../src/lib/sourceNames.ts";

describe("source names", () => {
  it("names the publisher and keeps the record number", () => {
    expect(sourceName({ sourceId: "cms" })).toBe("CMS State Drug Utilization Data");
    expect(sourceName({ sourceId: "th-median-price" })).toBe("Thai median price notice");
    expect(sourceLabel({ sourceId: "chembl37/activity/42" })).toBe("ChEMBL, activity 42");
    expect(sourceLabel({ sourceId: "NCT01234567" })).toBe("ClinicalTrials.gov, NCT01234567");
    expect(sourceLabel({ sourceId: "fda-orange-book" })).toBe("FDA Orange Book");
  });
  it("falls back to the issuer and then to the identifier", () => {
    expect(sourceName({ sourceId: "x/dip-1", issuer: "Thai DIP" })).toBe("Thai DIP");
    expect(sourceName({ sourceId: "x/dip-1" })).toBe("x/dip-1");
  });
});
