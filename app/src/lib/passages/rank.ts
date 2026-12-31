// Claim-to-passage ranking and safe highlight splitting.

import { BM25, compareCodePoints, tokens } from "./bm25.ts";
import type { PatentPassage, PassageKind } from "./segment.ts";

export interface RankedPassage {
  rank: number;
  locator: string;
  kind: PassageKind;
  number: number | null;
  text: string;
  score: number;
  /** Lowercased query terms that occur in this passage, sorted by code point. */
  matchedTerms: string[];
}

export const DEFAULT_TOP_K = 10;

/**
 * Rank passages for a claim with BM25 (same kernel as retrieval.py).
 * Returns [] when the claim has no tokens, no passages are supplied, or topK <= 0.
 * Ties keep canonical passage order (passage.order when present, else array order).
 */
export function rankPassages(
  claimText: string,
  passages: readonly PatentPassage[],
  topK: number = DEFAULT_TOP_K,
): RankedPassage[] {
  const queryTerms = Array.from(new Set(tokens(claimText ?? "")));
  if (queryTerms.length === 0 || passages.length === 0 || topK <= 0) return [];
  const ordered = passages
    .map((passage, index) => ({ passage, index }))
    .sort((a, b) => (a.passage.order ?? a.index) - (b.passage.order ?? b.index) || a.index - b.index)
    .map((entry) => entry.passage);
  const documents = new Map<string, string>();
  const byKey = new Map<string, PatentPassage>();
  for (const passage of ordered) {
    if (documents.has(passage.key)) continue;
    documents.set(passage.key, passage.text);
    byKey.set(passage.key, passage);
  }
  const model = new BM25(documents);
  const ranked = model.rank(claimText, { limit: topK });
  return ranked.map((entry, index) => {
    const passage = byKey.get(entry.key) as PatentPassage;
    const present = new Set(tokens(passage.text));
    const matchedTerms = queryTerms.filter((term) => present.has(term)).sort(compareCodePoints);
    return {
      rank: index + 1,
      locator: passage.locator,
      kind: passage.kind,
      number: passage.number,
      text: passage.text,
      score: entry.score,
      matchedTerms,
    };
  });
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

const HIGHLIGHT_TOKEN = /[\p{L}\p{N}]+/gu;

/**
 * Split text into plain and matched segments without changing the text.
 * Matched terms are compared case-insensitively on whole tokens, so user or
 * fetched text is rendered as text nodes only and never as markup.
 */
export function highlightSegments(text: string, terms: Iterable<string>): HighlightSegment[] {
  const wanted = new Set<string>();
  for (const term of terms) {
    const lower = String(term).toLowerCase();
    if (lower) wanted.add(lower);
  }
  const segments: HighlightSegment[] = [];
  const push = (value: string, match: boolean) => {
    if (!value) return;
    const last = segments[segments.length - 1];
    if (last && last.match === match) last.text += value;
    else segments.push({ text: value, match });
  };
  let cursor = 0;
  for (const found of text.matchAll(HIGHLIGHT_TOKEN)) {
    const start = found.index ?? 0;
    if (start > cursor) push(text.slice(cursor, start), false);
    const word = found[0];
    push(word, wanted.has(word.toLowerCase()));
    cursor = start + word.length;
  }
  if (cursor < text.length) push(text.slice(cursor), false);
  if (segments.length === 0 && text.length > 0) segments.push({ text, match: false });
  return segments;
}
