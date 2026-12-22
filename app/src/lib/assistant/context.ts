// Assistant context for the live dossier (LIVE-5). Turns the envelopes already fetched
// for the page into a compact list of facts the reader can inspect before sending.
// Every fact keeps the source label, the official query URL and the fetch time.

import { formatPeriod, summariseOrangeBook, summariseTrials } from "../liveDossier.ts";
import type {
  Envelope,
  OrangeBookData,
  ScmdData,
  TrialRecord,
  TrialsData,
} from "../live/index.ts";

export interface AssistantFact {
  /** Fact id such as "F1". */
  id: string;
  /** Plain-language statement drawn only from the fetched record. */
  text: string;
  /** Source label from the envelope. */
  source: string;
  /** Official query URL for the envelope. */
  url: string;
  /** ISO fetch time from the envelope. */
  fetchedAt: string;
}

export interface AssistantDossier {
  ingredient: string;
  typed?: string;
  orange?: Envelope<OrangeBookData> | null;
  trials?: Envelope<TrialsData> | null;
  scmd?: Envelope<ScmdData> | null;
}

export interface AssistantContext {
  facts: AssistantFact[];
  /** True when at least one fact was shortened or left out. */
  truncated: boolean;
  /** Characters of fact text kept across the list. */
  usedChars: number;
  /** The cap applied to fact text, in characters. */
  maxChars: number;
  /** Number of facts dropped because of the cap. */
  droppedCount: number;
}

/** Cap on the total characters of fact text sent in one question. */
export const MAX_CONTEXT_CHARS = 12_000;

const MAX_ANDA_HOLDERS = 20;
const MAX_PATENTS = 25;
const MAX_EXCLUSIVITIES = 15;
const MAX_VMPS = 3;
const MAX_TRIALS = 15;

interface FactDraft {
  text: string;
  source: string;
  url: string;
  fetchedAt: string;
}

function compact(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Accept either the named dossier fields or the envelopes under direct aliases. */
function envelopes(dossier: AssistantDossier): {
  orange: Envelope<OrangeBookData> | null;
  trials: Envelope<TrialsData> | null;
  scmd: Envelope<ScmdData> | null;
  ingredient: string;
} {
  const anyDossier = dossier as unknown as Record<string, unknown>;
  const pick = <T>(...names: string[]): Envelope<T> | null => {
    for (const name of names) {
      const value = anyDossier[name];
      if (value && typeof value === "object" && "fetchedAt" in (value as object)) {
        return value as Envelope<T>;
      }
    }
    return null;
  };
  return {
    orange: pick<OrangeBookData>("orange", "orangeBook"),
    trials: pick<TrialsData>("trials", "clinicalTrials"),
    scmd: pick<ScmdData>("scmd", "market"),
    ingredient: typeof dossier.ingredient === "string" ? dossier.ingredient.trim() : "",
  };
}

function orangeFacts(env: Envelope<OrangeBookData> | null, out: FactDraft[]): void {
  if (!env) return;
  const meta = { source: env.source, url: env.url, fetchedAt: env.fetchedAt };
  if (!env.data) {
    out.push({
      ...meta,
      text: `Orange Book fetch failed: ${compact(env.error ?? "no data returned")}.`,
    });
    return;
  }
  const summary = summariseOrangeBook(env.data);
  out.push({
    ...meta,
    text: `Orange Book query "${compact(env.data.query || "ingredient")}" returned ${summary.total} record(s), ${summary.returned} included in this page.`,
  });
  if (summary.rld) {
    const rld = summary.rld;
    const strengths = rld.strengths.length > 0 ? `, strengths: ${rld.strengths.join(", ")}` : "";
    out.push({
      ...meta,
      text: `Reference listed drug: ${compact(rld.brandName)}, application ${compact(rld.application)}, sponsor ${compact(rld.sponsorName || "not listed")}${strengths}.`,
    });
  } else {
    out.push({ ...meta, text: "Reference listed drug: not identified in the Orange Book records." });
  }
  out.push({
    ...meta,
    text: `Approved ANDA applications: ${summary.andaHolders.length} listed, ${summary.approvedAndaHolderCount} distinct approved sponsor(s): ${summary.approvedAndaHolderCount === 0 ? "none" : summary.andaHolders.filter((h) => h.approvalDate).map((h) => compact(h.sponsorName)).filter((v, i, a) => a.indexOf(v) === i).join("; ")}.`,
  });
  for (const holder of summary.andaHolders.slice(0, MAX_ANDA_HOLDERS)) {
    const strengths = holder.strengths.length > 0 ? `, strengths: ${holder.strengths.join(", ")}` : "";
    out.push({
      ...meta,
      text: `ANDA ${compact(holder.applicationNumber)} (${compact(holder.application)}), sponsor ${compact(holder.sponsorName)}, approval date ${holder.approvalDate ?? "not listed"}${strengths}.`,
    });
  }
  if (summary.andaHolders.length > MAX_ANDA_HOLDERS) {
    out.push({
      ...meta,
      text: `${summary.andaHolders.length - MAX_ANDA_HOLDERS} further ANDA holder row(s) are in the source record but not listed here.`,
    });
  }
  out.push({
    ...meta,
    text: `Orange Book patents listed: ${summary.patents.length}. Earliest expiry: ${summary.earliestExpiry ?? "not listed"}. Latest expiry: ${summary.latestExpiry ?? "not listed"}.`,
  });
  for (const patent of summary.patents.slice(0, MAX_PATENTS)) {
    const flags = `${patent.drugSubstance ? "drug substance" : ""}${patent.drugSubstance && patent.drugProduct ? ", " : ""}${patent.drugProduct ? "drug product" : ""}`;
    const use = patent.useCodes.length > 0 ? `, use codes: ${patent.useCodes.join(", ")}` : "";
    out.push({
      ...meta,
      text: `Patent ${compact(patent.patentNumber)}, expiry ${patent.expirationDate ?? "not listed"}${flags ? `, ${flags}` : ""}${use}.`,
    });
  }
  if (summary.patents.length > MAX_PATENTS) {
    out.push({
      ...meta,
      text: `${summary.patents.length - MAX_PATENTS} further Orange Book patent(s) are in the source record but not listed here.`,
    });
  }
  if (summary.exclusivities.length === 0) {
    out.push({ ...meta, text: "Orange Book exclusivities listed: none." });
  } else {
    for (const exclusivity of summary.exclusivities.slice(0, MAX_EXCLUSIVITIES)) {
      out.push({
        ...meta,
        text: `Exclusivity code ${compact(exclusivity.code)}, expiry ${exclusivity.expirationDate ?? "not listed"}.`,
      });
    }
    if (summary.exclusivities.length > MAX_EXCLUSIVITIES) {
      out.push({
        ...meta,
        text: `${summary.exclusivities.length - MAX_EXCLUSIVITIES} further exclusivity row(s) are in the source record but not listed here.`,
      });
    }
  }
}

function changePercent(series: Array<{ period: string; value: number }>): string | null {
  if (series.length < 2) return null;
  const sorted = [...series].sort((a, b) => a.period.localeCompare(b.period));
  const last = sorted[sorted.length - 1];
  const baseIndex = Math.max(0, sorted.length - 13);
  const base = sorted[baseIndex];
  if (!base || base.value <= 0 || baseIndex === sorted.length - 1) return null;
  const pct = ((last.value - base.value) / base.value) * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}% from ${base.period} to ${last.period}`;
}

function scmdFacts(env: Envelope<ScmdData> | null, out: FactDraft[], lang: "en" | "th"): void {
  if (!env) return;
  const meta = { source: env.source, url: env.url, fetchedAt: env.fetchedAt };
  if (!env.data) {
    out.push({
      ...meta,
      text: `NHS England SCMD fetch failed: ${compact(env.error ?? "no data returned")}.`,
    });
    return;
  }
  const data = env.data;
  out.push({
    ...meta,
    text: `NHS England SCMD query "${compact(data.query || "ingredient")}": latest month in source ${data.latestPeriod ? formatPeriod(data.latestPeriod, lang) : "unknown"}${data.isProvisional ? " (provisional)" : " (finalised)"}, months queried: ${data.months.length}, VMP matches: ${data.vmps.length}.`,
  });
  if (data.provisionalMonths.length > 0) {
    out.push({
      ...meta,
      text: `Months from the provisional publication: ${data.provisionalMonths.join(", ")}.`,
    });
  }
  for (const vmp of data.vmps.slice(0, MAX_VMPS)) {
    const series = [...vmp.series].sort((a, b) => a.period.localeCompare(b.period));
    const latest = series[series.length - 1];
    const change = changePercent(series);
    const unit = vmp.unitName ? ` ${compact(vmp.unitName)}` : "";
    out.push({
      ...meta,
      text: `VMP ${compact(vmp.name)} (SNOMED ${compact(vmp.snomedCode)}): latest month ${latest ? `${latest.period} at ${latest.value.toLocaleString("en-GB")}${unit}` : "not available"}, total across ${series.length} month(s) ${vmp.totalQuantity.toLocaleString("en-GB")}${unit}${change ? `, change ${change}` : ""}.`,
    });
    if (series.length >= 2) {
      const points = series.slice(-12).map((point) => `${point.period} ${point.value.toLocaleString("en-GB")}`).join(", ");
      out.push({ ...meta, text: `Monthly series for ${compact(vmp.name)} (last ${Math.min(12, series.length)} months): ${points}${unit ? `, unit${unit}` : ""}.` });
    }
  }
  if (data.vmps.length > MAX_VMPS) {
    out.push({
      ...meta,
      text: `${data.vmps.length - MAX_VMPS} further VMP match(es) are in the source record but not listed here.`,
    });
  }
}

function trialText(trial: TrialRecord): string {
  const phases = trial.phases.length > 0 ? trial.phases.join(", ") : "phase not listed";
  const dates = [
    trial.startDate ? `start ${trial.startDate}` : "",
    trial.completionDate ? `completion ${trial.completionDate}` : "",
    trial.lastUpdatePostDate ? `last update ${trial.lastUpdatePostDate}` : "",
  ].filter(Boolean).join(", ");
  return `Trial ${compact(trial.nctId)}: ${compact(trial.title || "title not listed")}. Status ${compact(trial.status || "not listed")}, ${phases}, sponsor ${compact(trial.sponsor ?? "not listed")}${dates ? `, ${dates}` : ""}.`;
}

function trialsFacts(env: Envelope<TrialsData> | null, out: FactDraft[]): void {
  if (!env) return;
  const meta = { source: env.source, url: env.url, fetchedAt: env.fetchedAt };
  if (!env.data) {
    out.push({
      ...meta,
      text: `ClinicalTrials.gov fetch failed: ${compact(env.error ?? "no data returned")}.`,
    });
    return;
  }
  const summary = summariseTrials(env.data);
  out.push({
    ...meta,
    text: `ClinicalTrials.gov query "${compact(env.data.query || "ingredient")}": ${summary.total} total, ${summary.trials.length} on this page, ${summary.recruitingCount ?? "unknown number"} recruiting.`,
  });
  for (const trial of summary.trials.slice(0, MAX_TRIALS)) {
    out.push({ ...meta, text: trialText(trial), url: trial.url || env.url });
  }
  if (summary.trials.length > MAX_TRIALS) {
    out.push({
      ...meta,
      text: `${summary.trials.length - MAX_TRIALS} further trial(s) are in the source record but not listed here.`,
    });
  }
}

/**
 * Build the capped fact list sent to the model. Facts are numbered F1, F2, ... in order.
 * When the running character count would pass MAX_CONTEXT_CHARS the last fact that fits is
 * shortened with a stated truncation marker and the remaining facts are dropped.
 */
export function buildAssistantContext(dossier: AssistantDossier): AssistantContext {
  const { orange, trials, scmd } = envelopes(dossier ?? ({ ingredient: "" } as AssistantDossier));
  const drafts: FactDraft[] = [];
  orangeFacts(orange, drafts);
  scmdFacts(scmd, drafts, "en");
  trialsFacts(trials, drafts);

  const facts: AssistantFact[] = [];
  let usedChars = 0;
  let truncated = false;
  let droppedCount = 0;

  for (let index = 0; index < drafts.length; index += 1) {
    const draft = drafts[index];
    const text = compact(draft.text);
    const remaining = MAX_CONTEXT_CHARS - usedChars;
    if (remaining <= 0) {
      truncated = true;
      droppedCount += 1;
      continue;
    }
    let kept = text;
    if (text.length > remaining) {
      truncated = true;
      const marker = " [truncated]";
      kept = remaining > marker.length ? text.slice(0, remaining - marker.length).trimEnd() + marker : text.slice(0, remaining);
    }
    facts.push({
      id: `F${facts.length + 1}`,
      text: kept,
      source: draft.source,
      url: draft.url,
      fetchedAt: draft.fetchedAt,
    });
    usedChars += kept.length;
  }

  return { facts, truncated, usedChars, maxChars: MAX_CONTEXT_CHARS, droppedCount };
}

/** Render facts as the plain-text block placed in the user message. */
export function formatFactsForPrompt(facts: AssistantFact[]): string {
  if (facts.length === 0) return "(no facts were supplied)";
  return facts.map((fact) => `[${fact.id}] ${fact.text} (source: ${fact.source})`).join("\n");
}
