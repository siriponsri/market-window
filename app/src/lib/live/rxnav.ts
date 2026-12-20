// RxNav (NLM): normalise a typed name to an ingredient (RxCUI).
// Flow: approximateTerm -> candidate list -> properties -> (if not IN) allrelated -> IN concept.

import { fetchJson, localErrorEnvelope } from "./fetcher";
import type { Envelope, RxNavCandidate, RxNavData, RxNavIngredient } from "./types";

const BASE = "https://rxnav.nlm.nih.gov/REST";
export const RXNAV_SOURCE = "RxNav (NLM)";

interface ApproxCandidateRaw {
  rxcui?: string;
  rxaui?: string;
  score?: string | number;
  rank?: string | number;
  name?: string;
  source?: string;
}

interface ApproxResponse {
  approximateGroup?: {
    inputTerm?: string | null;
    candidate?: ApproxCandidateRaw[];
  };
}

interface PropertiesResponse {
  properties?: {
    rxcui?: string;
    name?: string;
    tty?: string;
  };
}

interface RelatedResponse {
  allRelatedGroup?: {
    conceptGroup?: Array<{
      tty?: string;
      conceptProperties?: Array<{ rxcui?: string; name?: string; tty?: string }>;
    }>;
  };
}

export function approximateTermUrl(term: string, maxEntries = 10): string {
  return `${BASE}/approximateTerm.json?term=${encodeURIComponent(term)}&maxEntries=${maxEntries}`;
}

function toNumber(value: string | number | undefined): number | null {
  if (value === undefined || value === null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function normaliseCandidates(raw: ApproxCandidateRaw[] | undefined): RxNavCandidate[] {
  if (!Array.isArray(raw)) return [];
  const byRxcui = new Map<string, { candidate: RxNavCandidate; order: number; source: string }>();
  raw.forEach((entry, index) => {
    const rxcui = typeof entry.rxcui === "string" ? entry.rxcui.trim() : "";
    if (!rxcui) return;
    const name = typeof entry.name === "string" ? entry.name.trim() : "";
    const existing = byRxcui.get(rxcui);
    if (!existing) {
      byRxcui.set(rxcui, {
        candidate: { name, rxcui, score: toNumber(entry.score), rank: toNumber(entry.rank) },
        order: index,
        source: entry.source ?? "",
      });
      return;
    }
    // Prefer the first named entry for the same RxCUI (e.g. skip GS entries with no name).
    if (!existing.candidate.name && name) {
      existing.candidate.name = name;
      existing.order = index;
      existing.source = entry.source ?? existing.source;
    }
    if (existing.candidate.score === null) existing.candidate.score = toNumber(entry.score);
    if (existing.candidate.rank === null) existing.candidate.rank = toNumber(entry.rank);
  });
  return [...byRxcui.values()]
    .sort((a, b) => {
      const rankA = a.candidate.rank ?? Number.POSITIVE_INFINITY;
      const rankB = b.candidate.rank ?? Number.POSITIVE_INFINITY;
      return rankA !== rankB ? rankA - rankB : a.order - b.order;
    })
    .map((entry) => entry.candidate);
}

/**
 * Resolve a typed name to an ingredient. The approximate match handles brand
 * names ("Eliquis" -> apixaban) and small misspellings.
 */
export async function resolveIngredient(typedName: string): Promise<Envelope<RxNavData>> {
  const query = typedName.trim();
  const primaryUrl = approximateTermUrl(query);
  if (!query) {
    return localErrorEnvelope<RxNavData>(RXNAV_SOURCE, primaryUrl, "Enter a drug name");
  }

  const requests: string[] = [primaryUrl];
  const approx = await fetchJson<ApproxResponse>(primaryUrl, RXNAV_SOURCE);
  if (approx.error || !approx.data) {
    return { ...approx, data: { query, ingredient: null, candidates: [] }, urls: requests };
  }

  const candidates = normaliseCandidates(approx.data.approximateGroup?.candidate);
  const baseData = (ingredient: RxNavIngredient | null): RxNavData => ({ query, ingredient, candidates });

  if (candidates.length === 0) {
    return { ...approx, data: baseData(null), urls: requests };
  }

  // Try the top candidates in rank order. Transport failures on a candidate
  // lookup are returned as an error; a candidate with no IN concept falls through.
  for (const candidate of candidates.slice(0, 3)) {
    const propsUrl = `${BASE}/rxcui/${encodeURIComponent(candidate.rxcui)}/properties.json`;
    requests.push(propsUrl);
    const props = await fetchJson<PropertiesResponse>(propsUrl, RXNAV_SOURCE);
    if (props.error || !props.data) {
      // Keep the typed-name query URL as the envelope link; failing sub-request is in `urls`.
      return { ...props, url: primaryUrl, data: baseData(null), urls: requests };
    }
    const properties = props.data.properties;
    if (!properties) continue;
    const tty = properties.tty ?? "";
    const rxcui = properties.rxcui ?? candidate.rxcui;
    if (tty === "IN") {
      const name = properties.name ?? candidate.name;
      return { ...approx, data: baseData({ name, rxcui, tty }), urls: requests };
    }

    const relatedUrl = `${BASE}/rxcui/${encodeURIComponent(candidate.rxcui)}/allrelated.json`;
    requests.push(relatedUrl);
    const related = await fetchJson<RelatedResponse>(relatedUrl, RXNAV_SOURCE);
    if (related.error || !related.data) {
      // Keep the typed-name query URL as the envelope link; failing sub-request is in `urls`.
      return { ...related, url: primaryUrl, data: baseData(null), urls: requests };
    }
    const groups = related.data.allRelatedGroup?.conceptGroup ?? [];
    const ingredientGroup = groups.find((group) => group.tty === "IN");
    const ingredient = ingredientGroup?.conceptProperties?.find((entry) => entry.rxcui);
    if (ingredient?.rxcui) {
      return {
        ...approx,
        data: baseData({ name: ingredient.name ?? candidate.name, rxcui: ingredient.rxcui, tty: "IN" }),
        urls: requests,
      };
    }
  }

  return { ...approx, data: baseData(null), urls: requests };
}
