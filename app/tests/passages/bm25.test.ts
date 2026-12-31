import { describe, expect, it } from "vitest";
import { BM25, BM25_B, BM25_K1, BM25_STOPWORDS, compareCodePoints, tokens } from "../../src/lib/passages/bm25.ts";

describe("BM25 tokenizer and parameters", () => {
  it("matches the reference token regex on punctuation, case, digits and underscores", () => {
    expect(tokens("A porous ceramic core, size 0.5 to 5 micrometres.")).toEqual([
      "a",
      "porous",
      "ceramic",
      "core",
      "size",
      "0",
      "5",
      "to",
      "5",
      "micrometres",
    ]);
    // Python [^\W_]+ keeps letters and digits, drops underscore and symbols.
    expect(tokens("foo_bar baz-qux")).toEqual(["foo", "bar", "baz", "qux"]);
    expect(tokens("")).toEqual([]);
    expect(tokens("___ ---")).toEqual([]);
    // Like Python, combining marks are not word characters, so Thai text splits there too.
    expect(tokens("ข้อถือสิทธิ")).toEqual(["ข", "อถ", "อส", "ทธ"]);
  });

  it("uses k1 1.2, b 0.75 and no stopword removal", () => {
    expect(BM25_K1).toBe(1.2);
    expect(BM25_B).toBe(0.75);
    expect(BM25_STOPWORDS.size).toBe(0);
    const model = new BM25({ a: "the and of" });
    expect(model.rank("the")).toEqual([{ key: "a", score: expect.any(Number) }]);
    expect(model.rank("the")[0].score).toBeGreaterThan(0);
  });

  it("matches the closed-form BM25 score on a small corpus", () => {
    const docs = { a: "alpha beta", b: "beta gamma gamma", c: "delta" };
    const ranking = new BM25(docs).rank("alpha beta");
    // N = 3, avgdl = (2 + 3 + 1) / 3 = 2.
    const idfAlpha = Math.log1p((3 - 1 + 0.5) / (1 + 0.5));
    const idfBeta = Math.log1p((3 - 2 + 0.5) / (2 + 0.5));
    const normA = 1.2 * (1 - 0.75 + (0.75 * 2) / 2);
    const normB = 1.2 * (1 - 0.75 + (0.75 * 3) / 2);
    const scoreA = (idfAlpha * 1 * 2.2) / (1 + normA) + (idfBeta * 1 * 2.2) / (1 + normA);
    const scoreB = (idfBeta * 1 * 2.2) / (1 + normB);
    expect(ranking[0].key).toBe("a");
    expect(ranking[0].score).toBeCloseTo(scoreA, 12);
    expect(ranking[1].key).toBe("b");
    expect(ranking[1].score).toBeCloseTo(scoreB, 12);
    expect(ranking[2]).toEqual({ key: "c", score: 0 });
  });

  it("orders ties deterministically by canonical document order", () => {
    const docs = { second: "zzz", first: "yyy", third: "xxx" };
    expect(new BM25(docs).rank("nothing").map((r) => r.key)).toEqual(["second", "first", "third"]);
    expect(new BM25(Object.entries(docs)).rank("nothing").map((r) => r.key)).toEqual([
      "second",
      "first",
      "third",
    ]);
  });

  it("handles limit, exclude and empty inputs like the reference", () => {
    const model = new BM25({ a: "alpha", b: "alpha alpha", c: "beta" });
    expect(model.rank("alpha", { limit: 1 })).toHaveLength(1);
    expect(model.rank("alpha", { limit: 0 })).toEqual([]);
    expect(model.rank("alpha", { exclude: "a" }).map((r) => r.key)).toEqual(["b", "c"]);
    expect(new BM25({}).rank("alpha")).toEqual([]);
    expect(new BM25({ only: "alpha" }).rank("alpha", { exclude: "only" })).toEqual([]);
    expect(compareCodePoints("a", "b")).toBeLessThan(0);
    expect(compareCodePoints("alpha", "alpha")).toBe(0);
  });
});
