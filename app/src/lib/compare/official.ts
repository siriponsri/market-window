// Extra live lookups used by the answer checker (D122, LIVE-4), built on the
// shared live fetcher so timeout, retry, cache and error envelopes behave the same:
// - Orange Book records by patent number (openFDA `patents.patent_number` query)
// - one ClinicalTrials.gov v2 study by NCT id
// Nothing here throws to the UI; errors and 404 "not found" stay values.

import { fetchJson, localErrorEnvelope } from "../live/fetcher.ts";
import { formatFdaDate, ORANGEBOOK_SOURCE } from "../live/openfda.ts";
import { TRIALS_SOURCE } from "../live/trials.ts";
import type {
  Envelope,
  FdaActiveIngredient,
  OrangeBookData,
  OrangeBookExclusivity,
  OrangeBookPatent,
  OrangeBookProduct,
  OrangeBookRecord,
} from "../live/types.ts";

const FDA_BASE = "https://api.fda.gov/drug";
const TRIALS_BASE = "https://clinicaltrials.gov/api/v2/studies";
const TRIAL_FIELDS = "NCTId,BriefTitle,OverallStatus,InterventionName,LeadSponsorName";

interface OpenFdaMeta {
  last_updated?: string;
  results?: { skip?: number; limit?: number; total?: number };
}

interface OpenFdaResponse<T> {
  meta?: OpenFdaMeta;
  results?: T[];
}

interface RawOrangeBookProduct {
  product_number?: unknown;
  application_number?: unknown;
  application_type?: unknown;
  application_name?: unknown;
  application_full_name?: unknown;
  brand_name?: unknown;
  active_ingredients?: unknown;
  dosage_form?: unknown;
  route?: unknown;
  marketing_status?: unknown;
  reference_listed_drug?: unknown;
  reference_standard?: unknown;
  therapeutic_equivalence_codes?: unknown;
}

interface RawOrangeBookRecord {
  approval_date?: unknown;
  product_number?: unknown;
  products?: unknown;
  patents?: unknown;
  exclusivity?: unknown;
  exclusivities?: unknown;
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function activeIngredients(raw: unknown): FdaActiveIngredient[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((entry) => {
    const item = entry as { name?: unknown; strength?: unknown };
    return { name: text(item.name), strength: text(item.strength) };
  });
}

function normaliseProduct(raw: unknown): OrangeBookProduct {
  const item = raw as RawOrangeBookProduct;
  const codes = Array.isArray(item.therapeutic_equivalence_codes)
    ? item.therapeutic_equivalence_codes.filter((code): code is string => typeof code === "string")
    : [];
  return {
    productNumber: text(item.product_number),
    applicationNumber: text(item.application_number),
    applicationType: text(item.application_type),
    sponsorName: text(item.application_full_name) || text(item.application_name),
    brandName: text(item.brand_name),
    activeIngredients: activeIngredients(item.active_ingredients),
    dosageForm: text(item.dosage_form),
    route: text(item.route),
    marketingStatus: text(item.marketing_status),
    referenceListedDrug: item.reference_listed_drug === true,
    referenceStandard: item.reference_standard === true,
    teCodes: codes,
  };
}

function normalisePatent(raw: unknown): OrangeBookPatent {
  const item = raw as {
    patent_number?: unknown;
    expiration_date?: unknown;
    patent_submission_date?: unknown;
    drug_substance_flag?: unknown;
    drug_product_flag?: unknown;
    patent_use_code?: unknown;
  };
  return {
    patentNumber: text(item.patent_number),
    expirationDate: formatFdaDate(item.expiration_date),
    submissionDate: formatFdaDate(item.patent_submission_date),
    drugSubstanceFlag: item.drug_substance_flag === true,
    drugProductFlag: item.drug_product_flag === true,
    useCode: typeof item.patent_use_code === "string" ? item.patent_use_code : null,
  };
}

function normaliseExclusivity(raw: unknown): OrangeBookExclusivity {
  const item = raw as { exclusivity_code?: unknown; exclusivity_expiration_date?: unknown };
  return {
    code: text(item.exclusivity_code),
    expirationDate: formatFdaDate(item.exclusivity_expiration_date),
  };
}

function normaliseRecord(raw: unknown): OrangeBookRecord {
  const item = raw as RawOrangeBookRecord;
  const products = Array.isArray(item.products) ? item.products.map(normaliseProduct) : [];
  const patents = Array.isArray(item.patents) ? item.patents.map(normalisePatent) : [];
  const rawExclusivities = Array.isArray(item.exclusivity)
    ? item.exclusivity
    : Array.isArray(item.exclusivities)
      ? item.exclusivities
      : [];
  return {
    approvalDate: formatFdaDate(item.approval_date),
    productNumber: text(item.product_number),
    products,
    patents,
    exclusivities: rawExclusivities.map(normaliseExclusivity),
  };
}

function cleanPatentNumber(value: string): string {
  return value.replace(/[^0-9]/g, "").slice(0, 20);
}

export function orangeBookPatentUrl(patentNumber: string, limit = 1000): string {
  const search = `patents.patent_number:"${cleanPatentNumber(patentNumber)}"`;
  return `${FDA_BASE}/orangebook.json?search=${encodeURIComponent(search)}&limit=${limit}`;
}

/** Orange Book records whose record-level patent list contains this patent number. */
export async function fetchOrangeBookByPatent(
  patentNumber: string,
  options: { limit?: number } = {},
): Promise<Envelope<OrangeBookData>> {
  const cleaned = cleanPatentNumber(patentNumber);
  const url = orangeBookPatentUrl(cleaned, options.limit ?? 1000);
  if (!cleaned) return localErrorEnvelope<OrangeBookData>(ORANGEBOOK_SOURCE, url, "Enter a patent number");
  const envelope = await fetchJson<OpenFdaResponse<RawOrangeBookRecord>>(url, ORANGEBOOK_SOURCE);
  // openFDA answers "no matches" with HTTP 404 and error.code NOT_FOUND.
  if (envelope.error && envelope.status === 404 && (envelope.errorCode ?? "").toUpperCase() === "NOT_FOUND") {
    return {
      data: { query: cleaned, total: 0, results: [], lastUpdated: null },
      source: envelope.source,
      url: envelope.url,
      fetchedAt: envelope.fetchedAt,
    };
  }
  if (envelope.error || !envelope.data) return { ...envelope, data: null };
  const rawResults = Array.isArray(envelope.data.results) ? envelope.data.results : [];
  const results = rawResults.map(normaliseRecord);
  const metaTotal = envelope.data.meta?.results?.total;
  const total = typeof metaTotal === "number" && Number.isFinite(metaTotal) ? metaTotal : results.length;
  const data: OrangeBookData = {
    query: cleaned,
    total,
    results,
    lastUpdated: envelope.data.meta?.last_updated ?? null,
  };
  return { ...envelope, data, ...(total > results.length ? { truncated: true, total } : {}) };
}

// ---------------------------------------------------------------------------
// ClinicalTrials.gov v2: one study by NCT id
// ---------------------------------------------------------------------------

export interface NctLookupData {
  nctId: string;
  found: boolean;
  status: string;
  title: string;
  interventions: string[];
  url: string;
}

interface RawStudyResponse {
  protocolSection?: {
    identificationModule?: { nctId?: string; briefTitle?: string };
    statusModule?: { overallStatus?: string };
    armsInterventionsModule?: { interventions?: Array<{ name?: string }> };
  };
}

export function trialNctUrl(nctId: string): string {
  return `${TRIALS_BASE}/${encodeURIComponent(nctId)}?fields=${encodeURIComponent(TRIAL_FIELDS)}`;
}

/** One study by NCT id. A 404 is a normal "not found" value, not an error envelope. */
export async function fetchTrialByNct(nctId: string): Promise<Envelope<NctLookupData>> {
  const cleaned = nctId.trim().toUpperCase();
  const url = trialNctUrl(cleaned);
  if (!/^NCT\d{8}$/.test(cleaned)) {
    return localErrorEnvelope<NctLookupData>(TRIALS_SOURCE, url, "Enter an NCT id like NCT12345678");
  }
  const envelope = await fetchJson<RawStudyResponse>(url, TRIALS_SOURCE);
  const studyUrl = `https://clinicaltrials.gov/study/${cleaned}`;
  if (envelope.error) {
    if (envelope.status === 404) {
      return {
        data: { nctId: cleaned, found: false, status: "", title: "", interventions: [], url: studyUrl },
        source: envelope.source,
        url: envelope.url,
        fetchedAt: envelope.fetchedAt,
      };
    }
    return { ...envelope, data: null };
  }
  if (!envelope.data) return { ...envelope, data: null, error: "Empty response from ClinicalTrials.gov" };
  const section = envelope.data.protocolSection;
  if (!section) {
    return { ...envelope, data: null, error: "Unexpected response from ClinicalTrials.gov" };
  }
  const interventions = Array.isArray(section.armsInterventionsModule?.interventions)
    ? section.armsInterventionsModule.interventions
        .map((item) => (typeof item?.name === "string" ? item.name.trim() : ""))
        .filter(Boolean)
    : [];
  const data: NctLookupData = {
    nctId: (section.identificationModule?.nctId ?? cleaned).trim().toUpperCase(),
    found: true,
    status: (section.statusModule?.overallStatus ?? "").trim(),
    title: section.identificationModule?.briefTitle ?? "",
    interventions,
    url: studyUrl,
  };
  return { ...envelope, data };
}
