// Answer checker logic (D122, LIVE-4): deterministic classification of extracted
// claims against live official records, plus the orchestrator the page calls.
// No language model is used anywhere in this module.

import { fetchDrugsFda, fetchOrangeBook } from "../live/openfda.ts";
import type { DrugsFdaApplication, DrugsFdaData, Envelope, OrangeBookData } from "../live/types.ts";
import { extractAnswer, type ExtractedAnswer } from "./extract.ts";
import { containsIngredient, normaliseHolderName, normaliseIngredientName, normalisePatentNumber } from "./normalise.ts";
import { fetchOrangeBookByPatent, fetchTrialByNct, type NctLookupData } from "./official.ts";

export type PatentCheckStatus = "listed-this" | "listed-other" | "not-found" | "error";
export type ExpiryCheckStatus = "exact" | "different";
export type TrialCheckStatus = "recruiting-this" | "exists-other" | "not-found" | "error";
export type CompanyCheckStatus = "matched" | "not-matched" | "error";

interface CheckRowBase {
  id: string;
  kind: "patent" | "expiry" | "trial" | "company";
  status: string;
  linkUrl: string;
  fetchedAt: string;
  sourceLabel: string;
}

export interface PatentRow extends CheckRowBase {
  kind: "patent";
  status: PatentCheckStatus;
  patentNumber: string;
  otherIngredients: string[];
  listedDates: string[];
}

export interface ExpiryRow extends CheckRowBase {
  kind: "expiry";
  status: ExpiryCheckStatus;
  patentNumber: string;
  statedDate: string;
  listedDates: string[];
}

export interface TrialRow extends CheckRowBase {
  kind: "trial";
  status: TrialCheckStatus;
  nctId: string;
  trialStatus: string;
  listsIngredient: boolean;
}

export interface CompanyRow extends CheckRowBase {
  kind: "company";
  status: CompanyCheckStatus;
  rawName: string;
  normalised: string;
  matchedSponsors: string[];
  sponsorCount: number;
}

export type CheckRow = PatentRow | ExpiryRow | TrialRow | CompanyRow;

export type CheckNotice =
  | { kind: "error"; env: Envelope<unknown> }
  | { kind: "truncated"; env: Envelope<unknown>; shown: number; total: number };

export interface CheckReport {
  ingredient: string;
  extraction: ExtractedAnswer;
  rows: CheckRow[];
  notices: CheckNotice[];
}

export interface PatentClassification {
  status: "listed-this" | "listed-other" | "not-found";
  listedDates: string[];
  otherIngredients: string[];
}

function normalisedPatent(value: string): string {
  return normalisePatentNumber(value);
}

/**
 * Classify a patent number against Orange Book records. When the records are for
 * the selected ingredient, any record listing the patent counts as listed here.
 * When the records come from a patent-number lookup, records that do not include
 * this ingredient count as listed for another ingredient.
 */
export function classifyPatent(patentNumber: string, ingredient: string, data: OrangeBookData): PatentClassification {
  const target = normalisedPatent(patentNumber);
  const records = data.results ?? [];

  const dates = new Set<string>();
  const others = new Set<string>();
  let listedHere = false;
  let listedAnywhere = false;

  for (const record of records) {
    const matchingPatents = (record.patents ?? []).filter(
      (patent) => normalisedPatent(patent.patentNumber) === target,
    );
    if (matchingPatents.length === 0) continue;
    listedAnywhere = true;

    const activeNames = (record.products ?? []).flatMap((product) =>
      (product.activeIngredients ?? [])
        .map((active) => normaliseIngredientName(active.name ?? ""))
        .filter(Boolean),
    );
    const matchesIngredient = activeNames.some(
      (name) => containsIngredient(name, ingredient) || containsIngredient(ingredient, name),
    );
    if (matchesIngredient) {
      listedHere = true;
      for (const patent of matchingPatents) {
        if (patent.expirationDate) dates.add(patent.expirationDate);
      }
    } else {
      for (const name of activeNames) {
        if (!containsIngredient(name, ingredient) && !containsIngredient(ingredient, name)) others.add(name);
      }
    }
  }

  if (listedHere) {
    return { status: "listed-this", listedDates: [...dates].sort(), otherIngredients: [] };
  }
  if (listedAnywhere) {
    return { status: "listed-other", listedDates: [], otherIngredients: [...others].sort() };
  }
  return { status: "not-found", listedDates: [], otherIngredients: [] };
}

/** Exact calendar-day equality against any listed expiry date for the patent. */
export function classifyExpiry(statedDate: string, listedDates: string[]): ExpiryCheckStatus {
  return listedDates.includes(statedDate) ? "exact" : "different";
}

export interface TrialClassification {
  status: "recruiting-this" | "exists-other" | "not-found";
  listsIngredient: boolean;
}

/** Recruiting with this ingredient, exists but fails either condition, or not found. */
export function classifyTrial(lookup: NctLookupData, ingredient: string): TrialClassification {
  if (!lookup.found) return { status: "not-found", listsIngredient: false };
  const listsIngredient = lookup.interventions.some((name) => containsIngredient(name, ingredient));
  const recruiting = lookup.status.trim().toUpperCase() === "RECRUITING";
  return {
    status: recruiting && listsIngredient ? "recruiting-this" : "exists-other",
    listsIngredient,
  };
}

export interface AndaSponsor {
  raw: string;
  normalised: string;
}

function isApprovedAnda(app: DrugsFdaApplication): boolean {
  if (!app.applicationNumber.trim().toUpperCase().startsWith("ANDA")) return false;
  return (app.submissions ?? []).some(
    (submission) => submission.type.trim().toUpperCase() === "ORIG" && submission.status.trim().toUpperCase() === "AP",
  );
}

/** Distinct normalised sponsors of approved ANDAs in Drugs@FDA results. */
export function approvedAndaSponsors(data: DrugsFdaData): AndaSponsor[] {
  const byNormalised = new Map<string, AndaSponsor>();
  for (const app of data.results ?? []) {
    if (!isApprovedAnda(app)) continue;
    const raw = app.sponsorName.trim();
    const normalised = normaliseHolderName(raw);
    if (!normalised || byNormalised.has(normalised)) continue;
    byNormalised.set(normalised, { raw, normalised });
  }
  return [...byNormalised.values()];
}

export interface CompanyClassification {
  matched: boolean;
  matchedSponsors: string[];
}

/** Exact match after the declared holder normalisation against approved ANDA sponsors. */
export function classifyCompany(company: string, sponsors: AndaSponsor[]): CompanyClassification {
  const normalised = normaliseHolderName(company);
  if (!normalised) return { matched: false, matchedSponsors: [] };
  const matchedSponsors = sponsors
    .filter((sponsor) => sponsor.normalised === normalised)
    .map((sponsor) => sponsor.raw);
  return { matched: matchedSponsors.length > 0, matchedSponsors };
}

function rowBase(env: Envelope<unknown>, linkUrl = env.url): Pick<CheckRowBase, "linkUrl" | "fetchedAt" | "sourceLabel"> {
  return { linkUrl, fetchedAt: env.fetchedAt, sourceLabel: env.source };
}

/** Run the full deterministic check against live official records. Never calls an LLM. */
export async function runAnswerCheck(ingredient: string, answerText: string): Promise<CheckReport> {
  const extraction = extractAnswer(answerText);
  const rows: CheckRow[] = [];
  const notices: CheckNotice[] = [];
  const seenNotices = new Set<string>();

  const addErrorNotice = (env: Envelope<unknown>): void => {
    const key = `error|${env.url}|${env.fetchedAt}`;
    if (seenNotices.has(key)) return;
    seenNotices.add(key);
    notices.push({ kind: "error", env });
  };
  const addTruncatedNotice = (env: Envelope<unknown>, shown: number, total: number): void => {
    if (total <= shown) return;
    const key = `truncated|${env.url}|${env.fetchedAt}`;
    if (seenNotices.has(key)) return;
    seenNotices.add(key);
    notices.push({ kind: "truncated", env, shown, total });
  };

  // Patents and stated expiry dates.
  let orangeEnv: Envelope<OrangeBookData> | null = null;
  if (extraction.patents.length > 0) {
    orangeEnv = await fetchOrangeBook(ingredient);
    if (!orangeEnv.error && orangeEnv.data) {
      addTruncatedNotice(orangeEnv, orangeEnv.data.results.length, orangeEnv.total ?? orangeEnv.data.total);
    }
  }

  for (const patent of extraction.patents) {
    let env: Envelope<OrangeBookData> = orangeEnv as Envelope<OrangeBookData>;
    let status: PatentCheckStatus;
    let otherIngredients: string[] = [];
    let listedDates: string[] = [];

    if (env.error || !env.data) {
      if (env.error) addErrorNotice(env);
      rows.push({
        id: `patent-${patent.number}`,
        kind: "patent",
        status: "error",
        patentNumber: patent.number,
        otherIngredients: [],
        listedDates: [],
        ...rowBase(env),
      });
      continue;
    }

    const first = classifyPatent(patent.number, ingredient, env.data);
    if (first.status === "listed-this") {
      status = "listed-this";
      listedDates = first.listedDates;
    } else {
      const lookupEnv = await fetchOrangeBookByPatent(patent.number);
      if (lookupEnv.error || !lookupEnv.data) {
        if (lookupEnv.error) addErrorNotice(lookupEnv);
        rows.push({
          id: `patent-${patent.number}`,
          kind: "patent",
          status: "error",
          patentNumber: patent.number,
          otherIngredients: [],
          listedDates: [],
          ...rowBase(lookupEnv),
        });
        continue;
      }
      addTruncatedNotice(lookupEnv, lookupEnv.data.results.length, lookupEnv.total ?? lookupEnv.data.total);
      env = lookupEnv;
      const lookup = classifyPatent(patent.number, ingredient, lookupEnv.data);
      status = lookup.status;
      otherIngredients = lookup.otherIngredients;
      listedDates = lookup.listedDates;
    }

    rows.push({
      id: `patent-${patent.number}`,
      kind: "patent",
      status,
      patentNumber: patent.number,
      otherIngredients,
      listedDates,
      ...rowBase(env),
    });

    if (status === "listed-this" && patent.expiry) {
      rows.push({
        id: `expiry-${patent.number}`,
        kind: "expiry",
        status: classifyExpiry(patent.expiry, listedDates),
        patentNumber: patent.number,
        statedDate: patent.expiry,
        listedDates,
        ...rowBase(env),
      });
    }
  }

  // Recruiting trials.
  for (const nctId of extraction.ncts) {
    const env = await fetchTrialByNct(nctId);
    if (env.error || !env.data) {
      if (env.error) addErrorNotice(env);
      rows.push({
        id: `trial-${nctId}`,
        kind: "trial",
        status: "error",
        nctId,
        trialStatus: "",
        listsIngredient: false,
        ...rowBase(env),
      });
      continue;
    }
    const classification = classifyTrial(env.data, ingredient);
    rows.push({
      id: `trial-${nctId}`,
      kind: "trial",
      status: classification.status,
      nctId,
      trialStatus: env.data.status,
      listsIngredient: classification.listsIngredient,
      ...rowBase(env, env.data.found ? env.data.url : env.url),
    });
  }

  // ANDA holders from Drugs@FDA, only when the answer had a structured company list.
  if (extraction.companies.length > 0) {
    const env = await fetchDrugsFda(ingredient);
    if (env.error || !env.data) {
      if (env.error) addErrorNotice(env);
      for (const company of extraction.companies) {
        rows.push({
          id: `company-${company.normalised}`,
          kind: "company",
          status: "error",
          rawName: company.raw,
          normalised: company.normalised,
          matchedSponsors: [],
          sponsorCount: 0,
          ...rowBase(env),
        });
      }
    } else {
      addTruncatedNotice(env, env.data.results.length, env.total ?? env.data.total);
      const sponsors = approvedAndaSponsors(env.data);
      for (const company of extraction.companies) {
        const classification = classifyCompany(company.raw, sponsors);
        rows.push({
          id: `company-${company.normalised}`,
          kind: "company",
          status: classification.matched ? "matched" : "not-matched",
          rawName: company.raw,
          normalised: company.normalised,
          matchedSponsors: classification.matchedSponsors,
          sponsorCount: sponsors.length,
          ...rowBase(env),
        });
      }
    }
  }

  return { ingredient, extraction, rows, notices };
}
