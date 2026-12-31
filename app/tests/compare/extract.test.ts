import { describe, expect, it } from "vitest";
import { extractAnswer } from "../../src/lib/compare/extract.ts";

const patentNumbers = (text: string) => extractAnswer(text).patents.map((patent) => patent.number);

describe("patent number extraction", () => {
  const cases: Array<[string, string[], string]> = [
    ["US 8,617,595 B2", ["8617595"], "comma form with kind code"],
    ["US8617595", ["8617595"], "plain form with US prefix"],
    ["8,617,595", ["8617595"], "bare comma form"],
    ["patent 8617595", ["8617595"], "plain form with patent keyword"],
    ["US Patent No. 8,617,595", ["8617595"], "US patent number wording"],
    ["Patent No. 8617595", ["8617595"], "patent number wording"],
    ["US 7,123,456", ["7123456"], "seven digits"],
    ["US 12,345,678", ["12345678"], "eight digits"],
    ["US 9,876,543 and US 9,876,544", ["9876543", "9876544"], "two patents"],
    ["US8617595 and patent 8,617,595", ["8617595"], "same patent repeated"],
    ["In 2026 the patent expired after 2024-2025 review.", [], "years are not patents"],
    ["NDA 8,617,595 was approved.", [], "NDA number is not a patent"],
    ["ANDA 8617595 is listed.", [], "ANDA number is not a patent"],
    ["Call (555) 861-7595 or 555-861-7595.", [], "phone-like numbers are not patents"],
    ["861.759.5123", [], "dotted phone-like number is not a patent"],
    ["Budget $8,617,595 and USD 8,617,595.", [], "currency amounts are not patents"],
    ["patent 123456", [], "six digits is too short"],
    ["patent 123456789", [], "nine digits is too long"],
    ["US 1234567890", [], "ten digit string is not a patent"],
    ["USPTO 8617595", [], "USPTO without US or patent keyword is not a patent"],
    ["Review dated 20240115", [], "eight digit date without patent keyword is not a patent"],
    ["Project 8617595 was mentioned.", [], "bare digits without comma or prefix are not a patent"],
  ];

  for (const [text, expected, label] of cases) {
    it(label, () => {
      expect(patentNumbers(text)).toEqual(expected);
    });
  }
});

describe("stated expiry next to a patent", () => {
  it("reads ISO dates after a patent", () => {
    expect(extractAnswer("US 8,617,595 B2 (expires 2029-03-15)").patents).toEqual([
      { number: "8617595", expiry: "2029-03-15" },
    ]);
  });

  it("reads Month D, YYYY dates and abbreviated months", () => {
    expect(extractAnswer("Patent 8617595 (March 15, 2029)").patents[0].expiry).toBe("2029-03-15");
    expect(extractAnswer("US 8,617,595 expires Mar 15, 2029").patents[0].expiry).toBe("2029-03-15");
  });

  it("reads a date placed immediately before the patent", () => {
    expect(extractAnswer("2029-03-15 (US 8,617,595)").patents[0].expiry).toBe("2029-03-15");
  });

  it("assigns each adjacent date to its nearest patent", () => {
    const patents = extractAnswer("US 8,617,595 (2029-03-15), US 8,617,596 (March 1, 2030)").patents;
    expect(patents).toEqual([
      { number: "8617595", expiry: "2029-03-15" },
      { number: "8617596", expiry: "2030-03-01" },
    ]);
  });

  it("ignores invalid calendar dates and dates far from a patent", () => {
    expect(extractAnswer("US 8,617,595 expires 2029-02-30").patents[0].expiry).toBeNull();
    expect(extractAnswer("US 8,617,595 expires February 30, 2029").patents[0].expiry).toBeNull();
    expect(extractAnswer(`US 8,617,595 ${"x".repeat(160)} 2029-03-15`).patents[0].expiry).toBeNull();
  });

  it("keeps an expiry when the same patent repeats without one", () => {
    expect(extractAnswer("US 8,617,595 (2029-03-15) and again US8617595").patents).toEqual([
      { number: "8617595", expiry: "2029-03-15" },
    ]);
  });
});

describe("NCT extraction", () => {
  const ncts = (text: string) => extractAnswer(text).ncts;

  it("reads NCT ids in either case and deduplicates", () => {
    expect(ncts("NCT12345678 and nct00001234 and NCT12345678")).toEqual(["NCT12345678", "NCT00001234"]);
  });

  it("accepts a space after the prefix", () => {
    expect(ncts("Trial NCT 12345678")).toEqual(["NCT12345678"]);
  });

  it("rejects wrong lengths and letter prefixes", () => {
    expect(ncts("NCT1234567 NCT123456789 XNCT12345678 NCT12345678A")).toEqual([]);
  });
});

describe("company extraction", () => {
  it("reads names from the JSON key anda_holders", () => {
    const result = extractAnswer('{"anda_holders": ["Teva Pharmaceuticals USA, Inc.", "Cipla Ltd"]}');
    expect(result.companiesSource).toBe("json");
    expect(result.companies.map((company) => company.raw)).toEqual(["Teva Pharmaceuticals USA, Inc.", "Cipla Ltd"]);
    expect(result.companies.map((company) => company.normalised)).toEqual(["teva pharmaceuticals usa", "cipla"]);
  });

  it("reads a fenced JSON object and object entries", () => {
    const result = extractAnswer('```json\n{"anda_holders": [{"name": "Sun Pharma Ltd."}, "Lupin"]}\n```');
    expect(result.companiesSource).toBe("json");
    expect(result.companies.map((company) => company.raw)).toEqual(["Sun Pharma Ltd.", "Lupin"]);
  });

  it("reads a line starting with ANDA holders and keeps legal suffixes with the name", () => {
    const result = extractAnswer("Here is a list.\nANDA holders: Teva Pharmaceuticals, Inc., Cipla Ltd; Sun Pharma Ltd.\nEnd.");
    expect(result.companiesSource).toBe("line");
    expect(result.companies.map((company) => company.raw)).toEqual([
      "Teva Pharmaceuticals, Inc.",
      "Cipla Ltd",
      "Sun Pharma Ltd.",
    ]);
  });

  it("reads a line starting with Generic manufacturers", () => {
    const result = extractAnswer("Generic manufacturers: Alembic Pharmaceuticals Ltd., Zydus");
    expect(result.companiesSource).toBe("line");
    expect(result.companies.map((company) => company.raw)).toEqual(["Alembic Pharmaceuticals Ltd.", "Zydus"]);
  });

  it("ignores names in prose and names outside a labelled line", () => {
    const result = extractAnswer("Teva Pharmaceuticals makes the generic. The ANDA holders are Teva and Cipla.");
    expect(result.companiesSource).toBe("none");
    expect(result.companies).toEqual([]);
  });

  it("ignores placeholder values and duplicates after normalisation", () => {
    expect(extractAnswer("ANDA holders: unknown").companies).toEqual([]);
    const duplicate = extractAnswer("ANDA holders: Cipla Ltd; CIPLA, Inc.");
    expect(duplicate.companies).toHaveLength(1);
  });

  it("uses the labelled line when JSON has no anda_holders key", () => {
    const result = extractAnswer('{"patents": []}\nANDA holders: Teva, Inc.');
    expect(result.companiesSource).toBe("line");
    expect(result.companies.map((company) => company.raw)).toEqual(["Teva, Inc."]);
  });
});
