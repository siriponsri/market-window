// Typed views over a verified pack. The Rust command layer (app/crates/mw-app-core) returns the
// same JSON for the same inputs; scripts/parity.mjs compares them.
// Only the default projection is visible: identity, M3 claims and their reachable sources.
import type { Pack, Source } from "./packReader.ts";

export interface PackSummary {
  release_id: string;
  release_version: string;
  kind: "track_a" | "historical_fixture";
  cutoff: string;
  jurisdiction: string;
  endpoint: string;
  outcome_status: string;
  manifest_sha256: string;
  roster_size: number;
  capacity: number;
  horizons: { months: number; ends_on: string }[];
}

export interface SearchHit {
  drug_id: string;
  normalized_names: string[];
  active_moiety_unii: string[];
  rank_24: number;
  budget_24: Budget;
}
export interface SearchResult {
  query: string;
  mode: "search" | "queue";
  total: number;
  hits: SearchHit[];
}

export type Budget = "inside" | "boundary" | "outside";

export interface HorizonView {
  months: number;
  ends_on: string;
  roster_size: number;
  capacity: number;
  rank: number;
  budget: Budget;
  m3: { native: number; calibrated: number; inclusion_probability: number };
  /** Citation number of this horizon's M3 claim. */
  cite: number;
}
export interface Citation {
  n: number;
  claim_id: string;
  locator: string;
  role: "observed" | "model_output";
  verification: "hash_matched" | "synthetic";
  source: Source;
  rights: { id: string; license: string; terms_url: string; attribution: string };
}
export interface DossierView {
  release: Omit<PackSummary, "roster_size" | "capacity" | "horizons">;
  drug: {
    drug_id: string;
    normalized_names: string[];
    active_moiety_unii: string[];
    nda_ids: string[];
    salt: null;
    route: null;
    form: null;
    strength: null;
  };
  window: { cutoff: string; last_supported: string; horizons: { months: number; ends_on: string }[] };
  horizons: HorizonView[];
  citations: Citation[];
}

export const SEARCH_LIMIT = 50;
export const QUEUE_PREVIEW = 10;

export function summarize(pack: Pack): PackSummary {
  const m = pack.metadata;
  return {
    release_id: m.release_id,
    release_version: m.release_version,
    kind: m.kind,
    cutoff: m.cutoff,
    jurisdiction: m.jurisdiction,
    endpoint: m.endpoint,
    outcome_status: m.outcome_status,
    manifest_sha256: pack.manifestSha256,
    roster_size: pack.identities.length,
    capacity: pack.queues[0].capacity,
    horizons: m.horizons.map((h) => ({ months: h.months, ends_on: h.ends_on })),
  };
}

function budgetOf(probability: number): Budget {
  return probability === 1 ? "inside" : probability > 0 ? "boundary" : "outside";
}

// ASCII-only upper-casing so the web and Rust layers agree on every input.
const asciiUpper = (s: string): string => s.replace(/[a-z]/g, (c) => c.toUpperCase());
const normalizeQuery = (q: string): string => asciiUpper(q.trim().split(/\s+/).join(" "));
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function m3Row(pack: Pack, index: 0 | 1, drugId: string) {
  // Forecast rows follow identity order, so the identity index addresses the row.
  const row = pack.forecasts[index].rows[pack.index.get(drugId)!];
  return row.claims.m3;
}

function hitFor(pack: Pack, drugId: string): SearchHit {
  const id = pack.identities[pack.index.get(drugId)!];
  const claim = m3Row(pack, 1, drugId);
  return {
    drug_id: id.drug_id,
    normalized_names: id.normalized_names,
    active_moiety_unii: id.active_moiety_unii,
    rank_24: pack.m3Ranks[1].get(drugId)!,
    budget_24: budgetOf(claim.inclusion_probability),
  };
}

/** Empty query lists the head of the 24 month M3 queue. Otherwise match name, UNII or drug ID. */
export function searchDrugs(pack: Pack, query: string): SearchResult {
  const q = normalizeQuery(query);
  if (q === "") {
    const slots = pack.queues[1].slots.slice(0, QUEUE_PREVIEW);
    return {
      query: "",
      mode: "queue",
      total: pack.queues[1].slots.length,
      hits: slots.map((s) => hitFor(pack, s.drug_id)),
    };
  }
  const scored: { id: string; score: number }[] = [];
  for (const id of pack.identities) {
    const exact =
      id.normalized_names.some((n) => n.startsWith(q)) || id.active_moiety_unii.some((u) => u === q);
    const loose =
      id.drug_id.includes(q) ||
      id.normalized_names.some((n) => n.includes(q)) ||
      id.active_moiety_unii.some((u) => u.startsWith(q));
    if (exact || loose) scored.push({ id: id.drug_id, score: exact ? 0 : 1 });
  }
  scored.sort((a, b) => a.score - b.score || cmp(a.id, b.id));
  return {
    query: q,
    mode: "search",
    total: scored.length,
    hits: scored.slice(0, SEARCH_LIMIT).map((s) => hitFor(pack, s.id)),
  };
}

function rightsFor(pack: Pack, id: string) {
  const entry = pack.rights.fields.find((e) => e.id === id)!;
  return { id: entry.id, license: entry.license, terms_url: entry.terms_url, attribution: entry.attribution };
}

export function buildDossier(pack: Pack, drugId: string): DossierView | null {
  const at = pack.index.get(drugId);
  if (at === undefined) return null;
  const id = pack.identities[at];
  const summary = summarize(pack);
  const sourceOf = (sourceId: string) => pack.metadata.sources.find((s) => s.source_id === sourceId)!;
  const citations: Citation[] = [
    {
      n: 1,
      claim_id: id.evidence.roster.claim_id,
      locator: id.evidence.roster.locator,
      role: id.evidence.roster.role,
      verification: id.evidence.roster.verification,
      source: sourceOf(id.evidence.roster.source_id),
      rights: rightsFor(pack, "project"),
    },
    {
      n: 2,
      claim_id: id.evidence.applications.claim_id,
      locator: id.evidence.applications.locator,
      role: id.evidence.applications.role,
      verification: id.evidence.applications.verification,
      source: sourceOf(id.evidence.applications.source_id),
      rights: rightsFor(pack, "identity"),
    },
  ];
  const horizons: HorizonView[] = ([0, 1] as const).map((i) => {
    const claim = pack.forecasts[i].rows[at].claims.m3;
    const n = citations.length + 1;
    citations.push({
      n,
      claim_id: claim.evidence.claim_id,
      locator: claim.evidence.locator,
      role: claim.evidence.role,
      verification: claim.evidence.verification,
      source: sourceOf(claim.evidence.source_id),
      rights: rightsFor(pack, "project"),
    });
    const horizon = pack.metadata.horizons[i];
    return {
      months: horizon.months,
      ends_on: horizon.ends_on,
      roster_size: pack.identities.length,
      capacity: pack.queues[i].capacity,
      rank: pack.m3Ranks[i].get(drugId)!,
      budget: budgetOf(claim.inclusion_probability),
      m3: { native: claim.native, calibrated: claim.calibrated, inclusion_probability: claim.inclusion_probability },
      cite: n,
    };
  });
  return {
    release: {
      release_id: summary.release_id,
      release_version: summary.release_version,
      kind: summary.kind,
      cutoff: summary.cutoff,
      jurisdiction: summary.jurisdiction,
      endpoint: summary.endpoint,
      outcome_status: summary.outcome_status,
      manifest_sha256: summary.manifest_sha256,
    },
    drug: {
      drug_id: id.drug_id,
      normalized_names: id.normalized_names,
      active_moiety_unii: id.active_moiety_unii,
      nda_ids: id.nda_ids,
      salt: null,
      route: null,
      form: null,
      strength: null,
    },
    window: {
      cutoff: summary.cutoff,
      last_supported: pack.metadata.horizons[1].ends_on,
      horizons: summary.horizons,
    },
    horizons,
    citations,
  };
}
