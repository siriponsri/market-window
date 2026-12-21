import { describe, expect, it } from "vitest";
import { highlightSegments, rankPassages } from "../../src/lib/passages/rank.ts";
import { projectPassages, type PatentPassage } from "../../src/lib/passages/segment.ts";

const passages: PatentPassage[] = projectPassages({
  claims: ["1. A porous ceramic water filter with a cylindrical housing."],
  description: [
    "[0001] A water filter includes a porous ceramic core.",
    "[0002] The housing is cylindrical and threaded at an inlet end.",
    "[0003] Packaging uses recycled cardboard.",
    "[0004] A leaflet explains replacement.",
  ],
});

describe("rankPassages", () => {
  it("ranks with score, locator and matched query terms", () => {
    const ranked = rankPassages("porous ceramic water filter", passages, 3);
    expect(ranked).toHaveLength(3);
    expect(ranked[0].rank).toBe(1);
    expect(ranked[0].locator).toBe("[0001]");
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
    expect(ranked[0].matchedTerms).toEqual(["ceramic", "filter", "porous", "water"]);
    expect(ranked[1].matchedTerms).toEqual(["ceramic", "filter", "porous", "water"]);
    expect(ranked[2].locator).toBe("[0002]");
    expect(ranked[2].matchedTerms).toEqual([]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it("breaks zero-score ties by canonical order deterministically", () => {
    const first = rankPassages("zzzz", passages, 10);
    expect(first.map((r) => r.locator)).toEqual([
      "Claim 1",
      "[0001]",
      "[0002]",
      "[0003]",
      "[0004]",
    ]);
    expect(first.every((r) => r.score === 0)).toBe(true);
    const reversed = [...passages].reverse();
    const second = rankPassages("zzzz", reversed, 10);
    expect(second.map((r) => r.locator)).toEqual(first.map((r) => r.locator));
  });

  it("returns empty results for empty inputs and non-positive limits", () => {
    expect(rankPassages("", passages, 10)).toEqual([]);
    expect(rankPassages("   --- ", passages, 10)).toEqual([]);
    expect(rankPassages("water", [], 10)).toEqual([]);
    expect(rankPassages("water", passages, 0)).toEqual([]);
    expect(rankPassages("water", passages, -1)).toEqual([]);
  });

  it("keeps duplicate passage text at separate locators", () => {
    const duplicate = projectPassages({
      description: ["[0001] Same water text.", "[0002] Same water text."],
    });
    const ranked = rankPassages("water", duplicate, 10);
    expect(ranked).toHaveLength(2);
    expect(ranked[0].score).toBeCloseTo(ranked[1].score, 12);
    expect(ranked.map((r) => r.locator)).toEqual(["[0001]", "[0002]"]);
  });
});

describe("highlightSegments", () => {
  it("splits text around matched whole tokens and preserves every character", () => {
    const text = "A porous ceramic core, porous-shell 0.5 and 5 micrometres.";
    const segments = highlightSegments(text, ["porous", "ceramic", "5"]);
    expect(segments.map((s) => s.text).join("")).toBe(text);
    expect(segments.filter((s) => s.match).map((s) => s.text)).toEqual([
      "porous",
      "ceramic",
      "porous",
      "5",
      "5",
    ]);
    expect(segments.filter((s) => s.match).every((s) => s.text.toLowerCase() !== "shell")).toBe(true);
  });

  it("matches case-insensitively and tolerates punctuation and empty inputs", () => {
    const text = "Water, WATER and water.";
    const segments = highlightSegments(text, ["WATER"]);
    expect(segments).toEqual([
      { text: "Water", match: true },
      { text: ", ", match: false },
      { text: "WATER", match: true },
      { text: " and ", match: false },
      { text: "water", match: true },
      { text: ".", match: false },
    ]);
    expect(highlightSegments("plain text", [])).toEqual([{ text: "plain text", match: false }]);
    expect(highlightSegments("", ["water"])).toEqual([]);
    expect(highlightSegments("___", ["water"])).toEqual([{ text: "___", match: false }]);
  });
});
