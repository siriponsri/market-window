// Live mode view model (D121, LIVE-2). Pure helpers over the LIVE-1 envelopes:
// search choices, Orange Book roll-ups, trial ordering, live forecast fitting and formatting.
// Nothing here invents a value: a missing field stays null and the UI says so.

import type { Key } from "./i18n.ts";
import { formatDay, type Lang } from "./dates.ts";
import {
  fetchJson,
  forecastSeries,
  resolveIngredient,
  RXNAV_SOURCE,
  type Envelope,
  type ForecastResult,
  type OrangeBookData,
  type OrangeBookExclusivity,
  type OrangeBookPatent,
  type OrangeBookProduct,
  type RxNavData,
  type RxNavIngredient,
  type ScmdVmp,
  type TrialRecord,
  type TrialsData,
} from "./live/index.ts";

// ---------------------------------------------------------------------------
// Search: resolve a typed name to ingredient choices (pick list when several)
// ---------------------------------------------------------------------------

export interface IngredientChoices {
  envelope: Envelope<RxNavData>;
  ingredients: RxNavIngredient[];
}

interface RawProperties {
  properties?: { rxcui?: string; name?: string; tty?: string };
}

interface RawRelated {
  allRelatedGroup?: {
    conceptGroup?: Array<{
      tty?: string;
      conceptProperties?: Array<{ rxcui?: string; name?: string }>;
    }>;
  };
}

async function ingredientsForRxcui(rxcui: string): Promise<RxNavIngredient[]> {
  const base = "https://rxnav.nlm.nih.gov/REST";
  const propsUrl = `${base}/rxcui/${encodeURIComponent(rxcui)}/properties.json`;
  const props = await fetchJson<RawProperties>(propsUrl, RXNAV_SOURCE);
  if (props.error || !props.data?.properties) return [];
  const properties = props.data.properties;
  const code = properties.rxcui ?? rxcui;
  const name = (properties.name ?? "").trim();
  if ((properties.tty ?? "").toUpperCase() === "IN" && code && name) {
    return [{ name, rxcui: code, tty: "IN" }];
  }
  const relatedUrl = `${base}/rxcui/${encodeURIComponent(rxcui)}/allrelated.json`;
  const related = await fetchJson<RawRelated>(relatedUrl, RXNAV_SOURCE);
  if (related.error || !related.data) return [];
  const groups = related.data.allRelatedGroup?.conceptGroup ?? [];
  const out: RxNavIngredient[] = [];
  for (const group of groups) {
    if ((group.tty ?? "").toUpperCase() !== "IN") continue;
    for (const entry of group.conceptProperties ?? []) {
      const id = (entry.rxcui ?? "").trim();
      const label = (entry.name ?? "").trim();
      if (id && label && !out.some((item) => item.rxcui === id)) out.push({ name: label, rxcui: id, tty: "IN" });
    }
  }
  return out;
}

/**
 * Resolve a typed name with RxNav. The primary ingredient comes from resolveIngredient;
 * when approximateTerm returns several concepts, the top few are checked for an IN
 * ingredient so distinct ingredients can be offered as a short pick list.
 */
export async function resolveIngredientChoices(typedName: string): Promise<IngredientChoices> {
  const envelope = await resolveIngredient(typedName);
  if (!envelope.data || (envelope.error && !envelope.data.ingredient)) {
    return { envelope, ingredients: envelope.data?.ingredient ? [envelope.data.ingredient] : [] };
  }
  const ingredients: RxNavIngredient[] = [];
  const add = (item: RxNavIngredient | null | undefined) => {
    if (!item || !item.rxcui || !item.name) return;
    if (!ingredients.some((existing) => existing.rxcui === item.rxcui)) ingredients.push(item);
  };
  add(envelope.data.ingredient);
  const candidates = envelope.data.candidates ?? [];
  if (envelope.data.ingredient && candidates.length > 1) {
    const seen = new Set<string>([envelope.data.ingredient.rxcui]);
    const others: string[] = [];
    for (const candidate of candidates) {
      const id = candidate.rxcui;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      others.push(id);
      if (others.length >= 3) break;
    }
    const groups = await Promise.all(others.map((id) => ingredientsForRxcui(id)));
    for (const group of groups) for (const item of group) add(item);
  }
  return { envelope, ingredients };
}

// ---------------------------------------------------------------------------
// Orange Book roll-up
// ---------------------------------------------------------------------------

export interface RldInfo {
  brandName: string;
  application: string;
  applicationNumber: string;
  sponsorName: string;
  strengths: string[];
}

export interface AndaHolder {
  application: string;
  applicationNumber: string;
  sponsorName: string;
  approvalDate: string | null;
  strengths: string[];
}

export interface PatentRow {
  patentNumber: string;
  expirationDate: string | null;
  drugSubstance: boolean;
  drugProduct: boolean;
  useCodes: string[];
}

export interface ExclusivityRow {
  code: string;
  expirationDate: string | null;
}

export interface TimelineEntry {
  date: string;
  kind: "patent" | "exclusivity";
  label: string;
}

export interface OrangeBookSummary {
  total: number;
  returned: number;
  rld: RldInfo | null;
  andaHolders: AndaHolder[];
  approvedAndaHolderCount: number;
  patents: PatentRow[];
  exclusivities: ExclusivityRow[];
  earliestExpiry: string | null;
  latestExpiry: string | null;
  timeline: TimelineEntry[];
}

export function formatApplicationNumber(applicationNumber: string, applicationType: string): string {
  const number = applicationNumber.trim();
  const type = applicationType.trim().toUpperCase();
  if (!number) return "";
  if (/^[A-Za-z]/.test(number)) return number;
  if (type === "N") return `NDA ${number}`;
  if (type === "A") return `ANDA ${number}`;
  if (type === "B") return `NDA ${number}`;
  return number;
}

// Orange Book strength fields can carry a bold note such as "**Federal Register determination
// that product was not discontinued...**" after the strength; keep the strength only.
function cleanStrength(raw: string): string {
  return raw.replace(/\*\*[^*]*\*\*/g, " ").replace(/\s+/g, " ").trim();
}

function strengthList(products: OrangeBookProduct[]): string[] {
  const set = new Set<string>();
  for (const product of products) {
    for (const ingredient of product.activeIngredients) {
      const strength = cleanStrength(ingredient.strength);
      if (strength) set.add(strength);
    }
  }
  return [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

function applicationKey(applicationNumber: string, applicationType: string): string {
  return `${applicationType.trim().toUpperCase()}:${applicationNumber.trim()}`;
}

/** First listed patent expiry on or after today (ISO date); null when every listed patent has expired. */
export function nextPatentExpiry(patents: Pick<PatentRow, "expirationDate">[], today: string): string | null {
  const upcoming = patents.map((patent) => patent.expirationDate).filter((date): date is string => date !== null && date >= today);
  return upcoming.sort()[0] ?? null;
}

export function summariseOrangeBook(data: OrangeBookData | null): OrangeBookSummary {
  const records = data?.results ?? [];
  const productsWithRecord = records.flatMap((record) =>
    record.products.map((product) => ({ product, approvalDate: record.approvalDate })),
  );

  // Reference listed drug: prefer an NDA-marketed RLD, then the lowest application number.
  const rldProducts = productsWithRecord.filter((entry) => entry.product.referenceListedDrug);
  const rldGroups = new Map<string, { product: OrangeBookProduct; products: OrangeBookProduct[]; type: string; number: string }>();
  for (const { product } of rldProducts) {
    const key = applicationKey(product.applicationNumber, product.applicationType);
    const existing = rldGroups.get(key);
    if (existing) existing.products.push(product);
    else {
      rldGroups.set(key, {
        product,
        products: [product],
        type: product.applicationType.trim().toUpperCase(),
        number: product.applicationNumber.trim(),
      });
    }
  }
  const rldSorted = [...rldGroups.values()].sort((a, b) => {
    const rank = (type: string) => (type === "N" ? 0 : type === "B" ? 1 : 2);
    return rank(a.type) - rank(b.type) || a.number.localeCompare(b.number);
  });
  const rldGroup = rldSorted[0];
  const rld: RldInfo | null = rldGroup
    ? {
        brandName: rldGroup.product.brandName.trim() || rldGroup.product.sponsorName.trim() || "Reference listed drug",
        application: formatApplicationNumber(rldGroup.number, rldGroup.type),
        applicationNumber: rldGroup.number,
        sponsorName: rldGroup.product.sponsorName.trim(),
        strengths: strengthList(rldGroup.products),
      }
    : null;

  // ANDA holders: one row per ANDA application, strengths merged across its records.
  const andaMap = new Map<
    string,
    { application: string; applicationNumber: string; sponsorName: string; approvalDate: string | null; strengths: Set<string> }
  >();
  for (const { product, approvalDate } of productsWithRecord) {
    if (product.applicationType.trim().toUpperCase() !== "A") continue;
    const number = product.applicationNumber.trim();
    if (!number) continue;
    const key = applicationKey(number, "A");
    let entry = andaMap.get(key);
    if (!entry) {
      entry = {
        application: formatApplicationNumber(number, "A"),
        applicationNumber: number,
        sponsorName: product.sponsorName.trim(),
        approvalDate,
        strengths: new Set<string>(),
      };
      andaMap.set(key, entry);
    }
    if (!entry.sponsorName && product.sponsorName.trim()) entry.sponsorName = product.sponsorName.trim();
    if (approvalDate && (!entry.approvalDate || approvalDate < entry.approvalDate)) entry.approvalDate = approvalDate;
    for (const ingredient of product.activeIngredients) {
      const strength = cleanStrength(ingredient.strength);
      if (strength) entry.strengths.add(strength);
    }
  }
  const andaHolders: AndaHolder[] = [...andaMap.values()]
    .map((entry) => ({
      application: entry.application,
      applicationNumber: entry.applicationNumber,
      sponsorName: entry.sponsorName || "Not listed",
      approvalDate: entry.approvalDate,
      strengths: [...entry.strengths].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    }))
    .sort((a, b) => {
      if (a.approvalDate && b.approvalDate && a.approvalDate !== b.approvalDate) return b.approvalDate.localeCompare(a.approvalDate);
      if (a.approvalDate && !b.approvalDate) return -1;
      if (!a.approvalDate && b.approvalDate) return 1;
      return a.sponsorName.localeCompare(b.sponsorName);
    });
  const approvedAndaHolderCount = new Set(
    andaHolders.filter((holder) => holder.approvalDate).map((holder) => holder.sponsorName.trim().toUpperCase()),
  ).size;

  // Patents: same patent number can appear on several Orange Book records; merge flags and use codes.
  const patentMap = new Map<
    string,
    { patentNumber: string; expirationDate: string | null; drugSubstance: boolean; drugProduct: boolean; useCodes: Set<string> }
  >();
  for (const record of records) {
    for (const patent of record.patents as OrangeBookPatent[]) {
      const number = patent.patentNumber.trim();
      if (!number) continue;
      let entry = patentMap.get(number);
      if (!entry) {
        entry = {
          patentNumber: number,
          expirationDate: patent.expirationDate,
          drugSubstance: false,
          drugProduct: false,
          useCodes: new Set<string>(),
        };
        patentMap.set(number, entry);
      } else if (!entry.expirationDate && patent.expirationDate) {
        entry.expirationDate = patent.expirationDate;
      }
      entry.drugSubstance = entry.drugSubstance || patent.drugSubstanceFlag;
      entry.drugProduct = entry.drugProduct || patent.drugProductFlag;
      if (patent.useCode && patent.useCode.trim()) entry.useCodes.add(patent.useCode.trim());
    }
  }
  const patents: PatentRow[] = [...patentMap.values()]
    .map((entry) => ({
      patentNumber: entry.patentNumber,
      expirationDate: entry.expirationDate,
      drugSubstance: entry.drugSubstance,
      drugProduct: entry.drugProduct,
      useCodes: [...entry.useCodes].sort(),
    }))
    .sort((a, b) => {
      if (a.expirationDate && b.expirationDate && a.expirationDate !== b.expirationDate) {
        return a.expirationDate.localeCompare(b.expirationDate);
      }
      if (a.expirationDate && !b.expirationDate) return -1;
      if (!a.expirationDate && b.expirationDate) return 1;
      return a.patentNumber.localeCompare(b.patentNumber);
    });
  const expiries = patents.map((patent) => patent.expirationDate).filter((date): date is string => Boolean(date)).sort();
  const earliestExpiry = expiries[0] ?? null;
  const latestExpiry = expiries[expiries.length - 1] ?? null;

  const exclusivityMap = new Map<string, ExclusivityRow>();
  for (const record of records) {
    for (const exclusivity of record.exclusivities as OrangeBookExclusivity[]) {
      const code = exclusivity.code.trim();
      if (!code) continue;
      const key = `${code}|${exclusivity.expirationDate ?? ""}`;
      if (!exclusivityMap.has(key)) exclusivityMap.set(key, { code, expirationDate: exclusivity.expirationDate });
    }
  }
  const exclusivities = [...exclusivityMap.values()].sort((a, b) => {
    if (a.expirationDate && b.expirationDate && a.expirationDate !== b.expirationDate) {
      return a.expirationDate.localeCompare(b.expirationDate);
    }
    if (a.expirationDate && !b.expirationDate) return -1;
    if (!a.expirationDate && b.expirationDate) return 1;
    return a.code.localeCompare(b.code);
  });

  const timeline: TimelineEntry[] = [
    ...patents
      .filter((patent) => patent.expirationDate)
      .map((patent) => ({ date: patent.expirationDate as string, kind: "patent" as const, label: patent.patentNumber })),
    ...exclusivities
      .filter((exclusivity) => exclusivity.expirationDate)
      .map((exclusivity) => ({
        date: exclusivity.expirationDate as string,
        kind: "exclusivity" as const,
        label: exclusivity.code,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind) || a.label.localeCompare(b.label));

  return {
    total: data?.total ?? 0,
    returned: records.length,
    rld,
    andaHolders,
    approvedAndaHolderCount,
    patents,
    exclusivities,
    earliestExpiry,
    latestExpiry,
    timeline,
  };
}

// ---------------------------------------------------------------------------
// Trials roll-up
// ---------------------------------------------------------------------------

export interface TrialsSummary {
  total: number;
  /** Null when the registry count is unknown; never a count of one page alone. */
  recruitingCount: number | null;
  trials: TrialRecord[];
}

function trialSortDate(trial: TrialRecord): string {
  return trial.lastUpdatePostDate ?? trial.startDate ?? trial.completionDate ?? "";
}

export function summariseTrials(data: TrialsData | null): TrialsSummary {
  const seen = new Set<string>();
  const unique: TrialRecord[] = [];
  for (const trial of data?.studies ?? []) {
    if (!trial.nctId || seen.has(trial.nctId)) continue;
    seen.add(trial.nctId);
    unique.push(trial);
  }
  const total = data?.total ?? unique.length;
  const loadedRecruiting = unique.filter((trial) => trial.status.trim().toUpperCase() === "RECRUITING").length;
  const recruitingCount =
    data?.recruitingTotal !== undefined ? data.recruitingTotal : total > unique.length ? null : loadedRecruiting;
  const trials = [...unique].sort((a, b) => {
    const aRecruiting = a.status.trim().toUpperCase() === "RECRUITING" ? 0 : 1;
    const bRecruiting = b.status.trim().toUpperCase() === "RECRUITING" ? 0 : 1;
    return aRecruiting - bRecruiting || trialSortDate(b).localeCompare(trialSortDate(a)) || a.nctId.localeCompare(b.nctId);
  });
  return { total, recruitingCount, trials };
}

export function trialStatusKey(status: string): Key | null {
  switch (status.trim().toUpperCase()) {
    case "RECRUITING":
      return "liveStatusRecruiting";
    case "ACTIVE_NOT_RECRUITING":
      return "liveStatusActiveNotRecruiting";
    case "COMPLETED":
      return "liveStatusCompleted";
    case "NOT_YET_RECRUITING":
      return "liveStatusNotYetRecruiting";
    case "ENROLLING_BY_INVITATION":
      return "liveStatusEnrollingByInvitation";
    case "TERMINATED":
      return "liveStatusTerminated";
    case "WITHDRAWN":
      return "liveStatusWithdrawn";
    case "SUSPENDED":
      return "liveStatusSuspended";
    case "UNKNOWN":
      return "liveStatusUnknown";
    default:
      return null;
  }
}

export function trialPhaseKey(phase: string): Key | null {
  switch (phase.trim().toUpperCase()) {
    case "EARLY_PHASE1":
      return "livePhaseEarly1";
    case "PHASE1":
      return "livePhase1";
    case "PHASE2":
      return "livePhase2";
    case "PHASE3":
      return "livePhase3";
    case "PHASE4":
      return "livePhase4";
    case "NA":
      return "livePhaseNA";
    default:
      return null;
  }
}

/** Readable fallback for a raw enum code that has no dictionary key. */
export function humaniseCode(code: string): string {
  const text = code.trim().replace(/[_-]+/g, " ").toLowerCase();
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ---------------------------------------------------------------------------
// Live forecast, newest fetch and formatting
// ---------------------------------------------------------------------------

export type VmpForecast = { ok: true; forecast: ForecastResult } | { ok: false; reason: string };

export function forecastForVmp(vmp: ScmdVmp, asOf: string, horizon = 12): VmpForecast {
  const series = [...vmp.series].sort((a, b) => a.period.localeCompare(b.period));
  if (series.length < 2) return { ok: false, reason: "short" };
  try {
    return {
      ok: true,
      forecast: forecastSeries(series, { horizon, seasonLength: 12, asOf }),
    };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

export function newestFetch(envelopes: Array<Envelope<unknown> | null | undefined>): string | null {
  let newest = 0;
  let iso: string | null = null;
  for (const envelope of envelopes) {
    if (!envelope?.fetchedAt) continue;
    const time = Date.parse(envelope.fetchedAt);
    if (Number.isFinite(time) && time > newest) {
      newest = time;
      iso = envelope.fetchedAt;
    }
  }
  return iso;
}

export function formatFetchTime(iso: string, lang: Lang, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const locale = lang === "th" ? "th-TH-u-ca-buddhist-nu-latn" : "en-GB";
  try {
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  }
}

export function formatPeriod(period: string, lang: Lang, withYear = true, timeZone = "UTC"): string {
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) return period;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  const locale = lang === "th" ? "th-TH-u-ca-buddhist-nu-latn" : "en-US";
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone,
  }).format(date);
}

export function formatPeriodList(periods: string[], lang: Lang): string {
  return periods.map((period) => formatPeriod(period, lang).replaceAll(" ", " ")).join(", ");
}

/** Trial dates can be a full day, a month (`YYYY-MM`) or a year; keep the precision the source gave. */
export function formatTrialDate(value: string | null, lang: Lang): string {
  if (!value) return "";
  const text = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return formatDay(text, lang);
  if (/^\d{4}-\d{2}$/.test(text)) return formatPeriod(text, lang);
  return text;
}
