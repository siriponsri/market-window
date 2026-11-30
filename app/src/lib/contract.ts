// What the screens expect from the readers (types only, no logic). The TypeScript reader and the
// Rust command layer must return these shapes as the same JSON (pack contract 1.1.0, see
// data-pack/SPEC.md). Every field marked optional is read defensively, so a reader that does not
// supply it yet degrades to the earlier behaviour instead of breaking the screen.
import type { Citation, DossierView, SearchHit } from "./view.ts";

// ---- Track A names (pack 1.1.0, names.json) ----

/** `display_name` is Pack::display_name. `matched_alias` is the registry name that matched when no
 *  displayed name did (for example a brand name), or null. */
export type NamedHit = SearchHit & { display_name?: string; matched_alias?: string | null };

/** `aliases` holds the first registry synonyms and `alias_total` how many exist. `name_cite` is the
 *  number of the citation that resolves the FDA GSRS name line, or null for a legacy pack. */
export type NamedDrug = DossierView["drug"] & {
  display_name?: string;
  aliases?: string[];
  alias_total?: number;
  name_cite?: number | null;
};

// ---- Historical replay (pack kind `replay`, separate explicit reveal) ----

/** Source as shown in the replay views. Before the reveal, `retrieved_on` must be absent: it is a
 *  2026 date and replay screens carry no date after the as-of date. */
export interface ReplaySource {
  source_id: string;
  member: string;
  edition: string;
  issuer: string;
  canonical_url: string | null;
  published_on: string;
  evidence_through: string;
  sha256: string;
  retrieved_on?: string;
}

export interface ReplayCitation {
  n: number;
  claim_id: string;
  locator: string;
  role: "observed" | "model_output";
  verification: "hash_matched" | "synthetic";
  source: ReplaySource;
  rights: { id: string; license: string; terms_url: string; attribution: string };
}

export interface ReplaySummary {
  release_id: string;
  release_version: string;
  /** The as-of date, 2014-01-01. */
  as_of: string;
  /** Length of the decision window in months (24). Its end date is NOT part of the default view. */
  window_months: number;
  manifest_sha256: string;
  case_count: number;
}

/** Default view. No classification, rank, outcome date, later source or count derived from them. */
export interface ReplayListView {
  summary: ReplaySummary;
  cases: { drug_id: string; display_name: string }[];
}

export interface ReplayCaseView {
  summary: ReplaySummary;
  drug_id: string;
  display_name: string;
  listed_products: string[];
  listed_us_patent: string;
  /** Citations 1 (products) and 2 (patent), from the archived Orange Book only. */
  citations: ReplayCitation[];
}

export type ReplayClassification = "miss" | "catch" | "false_alarm";

/** Loaded only by the explicit reveal call. */
export interface ReplayRevealView {
  drug_id: string;
  classification: ReplayClassification;
  /** null means no final original ANDA was observed in the window. */
  first_final_anda_date: string | null;
  /** The window end (as-of date plus window_months). Shown only after the reveal. */
  window_end: string;
  development_rank: number;
  development_queue_size: number;
  /** Later sources, numbered 3 and 4 in continuation of the default citations. */
  citations: ReplayCitation[];
}

/** Calls the screens make. `replayReveal` is never called before the user presses Reveal, is not
 *  prefetched, and its result is not cached by the screens (it is cleared when the view is left). */
export interface ReplayApi {
  replayCases(): Promise<ReplayListView>;
  replayCase(drugId: string): Promise<ReplayCaseView | null>;
  replayReveal(drugId: string): Promise<ReplayRevealView>;
}

/** A citation the evidence drawer can show. */
export type DrawerCite = Citation | ReplayCitation;

export type { G3Api, ModuleQuery, ModuleView, LocalAction, ActionResult } from "./g3/index.ts";
