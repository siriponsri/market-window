import { describe, expect, it } from "vitest";
import {
  claimLocator,
  paragraphLocator,
  projectPassages,
  segmentPatentText,
} from "../../src/lib/passages/segment.ts";

describe("projectPassages", () => {
  it("uses canonical order abstract, claims, paragraphs and keeps locators", () => {
    const passages = projectPassages({
      abstract: "An abstract.",
      claims: ["1. A first claim.", "2. A second claim."],
      description: ["[0012] A marked paragraph.", "An unmarked paragraph."],
    });
    expect(passages.map((p) => p.locator)).toEqual([
      "Abstract",
      "Claim 1",
      "Claim 2",
      "[0012]",
      "[0002]",
    ]);
    expect(passages.map((p) => p.order)).toEqual([0, 1, 2, 3, 4]);
    expect(passages.map((p) => p.kind)).toEqual([
      "abstract",
      "claim",
      "claim",
      "paragraph",
      "paragraph",
    ]);
    expect(passages.map((p) => p.number)).toEqual([null, 1, 2, 1, 2]);
  });

  it("skips missing, empty and whitespace-only texts", () => {
    const passages = projectPassages({
      abstract: "   ",
      claims: ["1. Kept claim.", "", null as unknown as string],
      description: ["[0001] Kept paragraph.", "\n\t"],
    });
    expect(passages.map((p) => p.locator)).toEqual(["Claim 1", "[0001]"]);
    expect(projectPassages({})).toEqual([]);
  });

  it("keeps identical text at separate locators as separate passages", () => {
    const passages = projectPassages({
      claims: ["Same text.", "Same text."],
      description: ["[0005] Same text.", "[0005] Same text."],
    });
    expect(passages).toHaveLength(4);
    expect(new Set(passages.map((p) => p.key)).size).toBe(4);
  });

  it("formats fallback paragraph locators with four digits and keeps markers", () => {
    expect(paragraphLocator("Plain paragraph", 3)).toBe("[0003]");
    expect(paragraphLocator("[0012] Marked paragraph", 7)).toBe("[0012]");
    expect(paragraphLocator("[123456] Long marker", 1)).toBe("[123456]");
    expect(claimLocator(4)).toBe("Claim 4");
  });
});

describe("segmentPatentText", () => {
  it("splits headings, numbered claims and marked paragraphs", () => {
    const raw = [
      "Abstract",
      "A water filter cartridge with a ceramic core.",
      "",
      "Claims",
      "1. A cartridge comprising a housing.",
      "2. The cartridge of claim 1, wherein the housing is cylindrical.",
      "",
      "Description",
      "[0001] The invention relates to filters.",
      "The paragraph continues here.",
      "",
      "[0012] A second marked paragraph.",
      "[0013] A third marked paragraph.",
    ].join("\n");

    const doc = segmentPatentText(raw);
    expect(doc.abstract).toBe("A water filter cartridge with a ceramic core.");
    expect(doc.claims).toEqual([
      "1. A cartridge comprising a housing.",
      "2. The cartridge of claim 1, wherein the housing is cylindrical.",
    ]);
    expect(doc.description).toEqual([
      "[0001] The invention relates to filters. The paragraph continues here.",
      "[0012] A second marked paragraph.",
      "[0013] A third marked paragraph.",
    ]);

    const passages = projectPassages(doc);
    expect(passages.map((p) => p.locator)).toEqual([
      "Abstract",
      "Claim 1",
      "Claim 2",
      "[0001]",
      "[0012]",
      "[0013]",
    ]);
    expect(passages[2].text).toContain("wherein the housing is cylindrical");
    expect(passages[3].text.startsWith("[0001]")).toBe(true);
  });

  it("detects numbered claims and marked paragraphs without headings", () => {
    const raw = [
      "1. A first claim.",
      "2. A second claim.",
      "",
      "[0007] Paragraph seven.",
      "[0009] Paragraph nine.",
    ].join("\n");
    const doc = segmentPatentText(raw);
    expect(doc.claims).toEqual(["1. A first claim.", "2. A second claim."]);
    expect(doc.description).toEqual(["[0007] Paragraph seven.", "[0009] Paragraph nine."]);
    expect(doc.abstract).toBeNull();
    expect(projectPassages(doc).map((p) => p.locator)).toEqual([
      "Claim 1",
      "Claim 2",
      "[0007]",
      "[0009]",
    ]);
  });

  it("handles Windows line endings and empty input", () => {
    expect(segmentPatentText("")).toEqual({ abstract: null, claims: [], description: [] });
    expect(segmentPatentText("   \r\n\r\n ")).toEqual({
      abstract: null,
      claims: [],
      description: [],
    });
    const doc = segmentPatentText("Claims\r\n\r\n1. A claim.\r\n\r\nDescription\r\n\r\n[0001] Text.\r\n");
    expect(doc.claims).toEqual(["1. A claim."]);
    expect(doc.description).toEqual(["[0001] Text."]);
  });
});
