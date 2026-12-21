// Okapi BM25 matching claim-passage-locator `retrieval.py` (Apache-2.0, same author).
// Tokenizer: Python `re.findall(r"[^\W_]+", text.lower())` -> in JavaScript the
// Unicode letter/number runs `[\p{L}\p{N}]+` on the lowercased text. Stop handling:
// the reference removes no stopwords; all tokens are indexed.
// Parameters: k1 = 1.2, b = 0.75. IDF = log1p((N - df + 0.5) / (df + 0.5)).
// Score increment = idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * dl / avgdl)).
// Ties are ordered by canonical document order (the reference's slot key order).

export const BM25_K1 = 1.2;
export const BM25_B = 0.75;
/** The reference applies no stopword filtering; kept explicit for parity checks. */
export const BM25_STOPWORDS: ReadonlySet<string> = new Set<string>();

const TOKEN = /[\p{L}\p{N}]+/gu;

export function tokens(text: string): string[] {
  return text.toLowerCase().match(TOKEN) ?? [];
}

export function compareCodePoints(left: string, right: string): number {
  const a = Array.from(left);
  const b = Array.from(right);
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    const ca = a[i].codePointAt(0) as number;
    const cb = b[i].codePointAt(0) as number;
    if (ca !== cb) return ca - cb;
  }
  return a.length - b.length;
}

export interface RankedKey {
  key: string;
  score: number;
}

export interface BM25Options {
  limit?: number;
  exclude?: string;
}

/** One BM25 index over a fixed passage set (same API shape as retrieval.py BM25). */
export class BM25 {
  private readonly lengths = new Map<string, number>();
  private readonly order = new Map<string, number>();
  private readonly postings = new Map<string, Map<string, number>>();
  private readonly average: number;

  constructor(documents: Record<string, string> | Iterable<[string, string]>) {
    const entries: Array<[string, string]> = Array.isArray(documents)
      ? documents
      : documents instanceof Map
        ? Array.from(documents.entries())
        : Symbol.iterator in (documents as object) && typeof (documents as { [Symbol.iterator]?: unknown })[Symbol.iterator] === "function"
          ? Array.from(documents as Iterable<[string, string]>)
          : Object.entries(documents as Record<string, string>);
    let total = 0;
    for (const [key, document] of entries) {
      if (!this.order.has(key)) this.order.set(key, this.order.size);
      const words = tokens(document);
      this.lengths.set(key, words.length);
      total += words.length;
      const counts = new Map<string, number>();
      for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
      for (const [term, count] of counts) {
        let posting = this.postings.get(term);
        if (!posting) {
          posting = new Map();
          this.postings.set(term, posting);
        }
        posting.set(key, count);
      }
    }
    this.average = this.lengths.size > 0 ? total / this.lengths.size : 0;
  }

  rank(query: string, options: BM25Options = {}): RankedKey[] {
    const { limit, exclude } = options;
    const lengths = this.lengths;
    const size = lengths.size - (exclude !== undefined && lengths.has(exclude) ? 1 : 0);
    if (size <= 0) return [];
    const scores = new Map<string, number>();
    for (const key of lengths.keys()) {
      if (key !== exclude) scores.set(key, 0);
    }
    const average =
      size > 0 ? (this.average * lengths.size - (lengths.get(exclude ?? "") ?? 0)) / size : 0;
    const queryTerms = Array.from(new Set(tokens(query))).sort(compareCodePoints);
    for (const term of queryTerms) {
      const posting = this.postings.get(term);
      if (!posting || posting.size === 0) continue;
      const df = posting.size - (exclude !== undefined && posting.has(exclude) ? 1 : 0);
      if (df <= 0) continue;
      const idf = Math.log1p((size - df + 0.5) / (df + 0.5));
      for (const [key, tf] of posting) {
        if (key === exclude) continue;
        const length = lengths.get(key) as number;
        const norm = BM25_K1 * (1 - BM25_B + (BM25_B * length) / average);
        const current = scores.get(key) as number;
        scores.set(key, current + (idf * tf * (BM25_K1 + 1)) / (tf + norm));
      }
    }
    for (const score of scores.values()) {
      if (!Number.isFinite(score)) throw new Error("non-finite score");
    }
    const ranked = Array.from(scores.keys()).sort((a, b) => {
      const diff = (scores.get(b) as number) - (scores.get(a) as number);
      if (diff !== 0) return diff;
      return (this.order.get(a) as number) - (this.order.get(b) as number);
    });
    const limited = limit === undefined ? ranked : ranked.slice(0, Math.max(0, limit));
    return limited.map((key) => ({ key, score: scores.get(key) as number }));
  }
}
