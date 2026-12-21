import { describe, expect, it } from "vitest";
import fixture from "./fixtures/parity.json";
import { BM25_B, BM25_K1, BM25_STOPWORDS } from "../../src/lib/passages/bm25.ts";
import { rankPassages } from "../../src/lib/passages/rank.ts";
import { projectPassages, segmentPatentText } from "../../src/lib/passages/segment.ts";

describe("BM25 parity with the reference Python implementation", () => {
  const input = fixture.input;

  it("matches the reference fixture metadata", () => {
    expect(BM25_K1).toBe(fixture.reference.bm25_k1);
    expect(BM25_B).toBe(fixture.reference.bm25_b);
    expect(BM25_STOPWORDS.size).toBe(0);
    expect(fixture.passage_count).toBe(12);
  });

  it("reproduces the projected passages and ranking scores", () => {
    const passages = projectPassages(input);
    expect(passages).toHaveLength(fixture.passage_count);
    const ranked = rankPassages(input.claim, passages, input.topK);
    expect(ranked).toHaveLength(fixture.ranking.length);
    expect(ranked.map((row) => row.locator)).toEqual(fixture.ranking.map((row) => row.locator));
    expect(ranked.map((row) => row.kind)).toEqual(fixture.ranking.map((row) => row.kind));
    expect(ranked.map((row) => row.number)).toEqual(fixture.ranking.map((row) => row.number));
    expect(ranked.map((row) => row.rank)).toEqual(fixture.ranking.map((row) => row.rank));
    for (let i = 0; i < ranked.length; i += 1) {
      expect(Math.abs(ranked[i].score - fixture.ranking[i].score)).toBeLessThan(1e-6);
      expect(ranked[i].matchedTerms).toEqual(fixture.ranking[i].matched_terms);
    }
  });

  it("gives the same ranking when the patent text is parsed from pasted text", () => {
    const raw = [
      "Abstract",
      input.abstract,
      "",
      "Claims",
      ...input.claims,
      "",
      "Description",
      ...input.description,
    ].join("\n");
    const passages = projectPassages(segmentPatentText(raw));
    const ranked = rankPassages(input.claim, passages, input.topK);
    expect(ranked.map((row) => row.locator)).toEqual(fixture.ranking.map((row) => row.locator));
    for (let i = 0; i < ranked.length; i += 1) {
      expect(Math.abs(ranked[i].score - fixture.ranking[i].score)).toBeLessThan(1e-6);
    }
  });
});
