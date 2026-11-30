import { displayName, normalizeSearch, searchIdentities, type Identity, type Pack, type ReplayCase, type ReplayPack, type ReplayReveal } from "./packReader.ts";
import {
  buildDossier, searchDrugs, SEARCH_LIMIT,
  type Citation, type DossierView as BaseDossier, type SearchHit as BaseHit, type SearchResult as BaseSearch,
} from "./view.ts";

import type { ReplayCaseView, ReplayCitation, ReplayListView, ReplayRevealView, ReplaySummary } from "./contract.ts";
export type { ReplayCaseView, ReplayListView, ReplayRevealView };

export interface SearchHit extends BaseHit {
  matched_alias: string | null;
  display_name: string;
}
export interface SearchResult extends BaseSearch {
  hits: SearchHit[];
}
export interface DossierView extends BaseDossier {
  drug: BaseDossier["drug"] & { display_name: string; aliases: string[]; alias_total: number; name_cite: number | null };
}

export function searchNamedDrugs(pack: Pack, query: string): SearchResult {
  const q = normalizeSearch(query);
  if (!q) {
    const queue = searchDrugs(pack, "");
    const hits = queue.hits.map((hit) => ({
      ...hit,
      matched_alias: null,
      display_name: displayName(pack, pack.identities[pack.index.get(hit.drug_id)!]),
    }));
    return { ...queue, hits };
  }
  const matches = searchIdentities(pack, q);
  const hits = matches.slice(0, SEARCH_LIMIT).map((row): SearchHit => {
    const claim = pack.forecasts[1].rows[pack.index.get(row.drug_id)!].claims.m3;
    const weight = claim.inclusion_probability;
    return {
      drug_id: row.drug_id,
      display_name: displayName(pack, row),
      matched_alias: matchedAlias(pack, row, q),
      normalized_names: row.normalized_names,
      active_moiety_unii: row.active_moiety_unii,
      rank_24: pack.m3Ranks[1].get(row.drug_id)!,
      budget_24: weight === 1 ? "inside" : weight > 0 ? "boundary" : "outside",
    };
  });
  return { query: q, mode: "search", total: matches.length, hits };
}

const aliasesFor = (pack: Pack, row: Identity) =>
  row.active_moiety_unii.flatMap((unii) => pack.namesByUnii.get(unii)?.synonyms ?? []);

function matchedAlias(pack: Pack, row: Identity, query: string): string | null {
  if (normalizeSearch(displayName(pack, row)).includes(query)) return null;
  let match: string | null = null;
  let grade = 3;
  for (const { name } of aliasesFor(pack, row)) {
    const normalized = normalizeSearch(name);
    if (normalized === query) return name;
    const score = normalized.startsWith(query) ? 1 : normalized.includes(query) ? 2 : 3;
    if (score < grade) {
      grade = score;
      match = name;
    }
  }
  return match;
}

export function buildNamedDossier(pack: Pack, drugId: string): DossierView | null {
  const dossier = buildDossier(pack, drugId);
  if (!dossier) return null;
  const row = pack.identities[pack.index.get(drugId)!];
  const distinct = new Map<string, number>();
  for (const { name, line } of aliasesFor(pack, row)) {
    if (!distinct.has(name)) distinct.set(name, line);
  }
  const aliases = [...distinct.keys()].slice(0, 5);
  const citations = [...dossier.citations];
  const source = pack.names?.source;
  const preferred = row.active_moiety_unii.flatMap((unii) => {
    const record = pack.namesByUnii.get(unii);
    return record ? [record.preferred_line] : [];
  });
  const nameCite = source && preferred.length ? citations.length + 1 : null;
  if (source && nameCite !== null) {
    const rights = pack.rights.fields.find(({ id }) => id === source.source_id)!;
    citations.push({
      n: nameCite,
      claim_id: `fda-unii-names/${drugId}`,
      locator: [...preferred, ...aliases.map((alias) => distinct.get(alias)!)].map((line) => `line:${line}`).join(", "),
      role: "observed", verification: "hash_matched", source,
      rights: { id: rights.id, license: rights.license, terms_url: rights.terms_url, attribution: rights.attribution },
    });
  }
  return { ...dossier, citations, drug: {
    ...dossier.drug, display_name: displayName(pack, row), aliases, alias_total: distinct.size, name_cite: nameCite,
  } };
}

function replaySummary(pack: ReplayPack): ReplaySummary {
  return {
    release_id: pack.metadata.release_id, release_version: pack.metadata.release_version,
    as_of: pack.metadata.cutoff, window_months: pack.metadata.horizons[0].months,
    manifest_sha256: pack.manifestSha256, case_count: pack.cases.length,
  };
}

export function listReplayCases(pack: ReplayPack): ReplayListView {
  return { summary: replaySummary(pack), cases: pack.cases.map(({ drug_id, display_name }) => ({ drug_id, display_name })) };
}

function replayCitation(n: number, evidence: ReplayCase["products_evidence"], source: ReplayCitation["source"], rights: Citation["rights"]): ReplayCitation {
  return {
    n, claim_id: evidence.claim_id, locator: evidence.locator, role: evidence.role,
    verification: evidence.verification, source,
    rights: { id: rights.id, license: rights.license, terms_url: rights.terms_url, attribution: rights.attribution },
  };
}

export function buildReplayCase(pack: ReplayPack, caseId: string): ReplayCaseView | null {
  const row = pack.cases.find(({ drug_id }) => drug_id === caseId);
  if (!row) return null;
  const { retrieved_on: _, ...source } = pack.metadata.sources[0];
  const rights = pack.rights.fields.find(({ id }) => id === source.source_id)!;
  return {
    summary: replaySummary(pack), drug_id: row.drug_id, display_name: row.display_name,
    listed_products: row.listed_products, listed_us_patent: row.listed_us_patent,
    citations: [row.products_evidence, row.patent_evidence].map((evidence, i) => replayCitation(i + 1, evidence, source, rights)),
  };
}

export function buildReplayReveal(pack: ReplayPack, reveal: ReplayReveal): ReplayRevealView {
  return {
    drug_id: reveal.drug_id, classification: reveal.classification, first_final_anda_date: reveal.first_final_anda_date,
    window_end: pack.metadata.horizons[0].ends_on,
    development_rank: reveal.development_rank, development_queue_size: reveal.development_queue_size,
    citations: reveal.sources.map(({ evidence, source, rights }, i) => replayCitation(i + 3, evidence, source, rights)),
  };
}

export { frozenBase as buildG3Base } from "./g3/a/registry.ts";
