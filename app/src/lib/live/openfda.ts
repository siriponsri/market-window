// openFDA: Drugs@FDA, NDC directory and Orange Book (no API key).
// Search uses active-ingredient names because openfda.generic_name misses some drugs
// (e.g. semaglutide) and the Orange Book has no openfda block.

import { fetchJson, localErrorEnvelope } from "./fetcher";
import type {
  DrugsFdaApplication,
  DrugsFdaData,
  DrugsFdaProduct,
  DrugsFdaSubmission,
  Envelope,
  FdaActiveIngredient,
  NdcData,
  NdcProduct,
  OrangeBookData,
  OrangeBookExclusivity,
  OrangeBookPatent,
  OrangeBookProduct,
  OrangeBookRecord,
} from "./types";

const BASE = "https://api.fda.gov/drug";
export const DRUGSFDA_SOURCE = "openFDA Drugs@FDA";
export const NDC_SOURCE = "openFDA NDC Directory";
export const ORANGEBOOK_SOURCE = "openFDA Orange Book";

interface OpenFdaMeta {
  last_updated?: string;
  results?: { skip?: number; limit?: number; total?: number };
}

interface OpenFdaResponse<T> {
  meta?: OpenFdaMeta;
  results?: T[];
}

function cleanQuery(query: string): string {
  return query
    .replace(/["\\]/g, " ")
    .replace(/[\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

/** FDA dates are `YYYYMMDD`; output `YYYY-MM-DD` (null when absent/invalid). */
export function formatFdaDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{8}$/.test(trimmed)) return `${trimmed.slice(0, 4)}-${trimmed.slice(4, 6)}-${trimmed.slice(6, 8)}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  return null;
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function isYes(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return value.trim().toLowerCase() === "yes" || value.trim().toLowerCase() === "true";
  return false;
}

function activeIngredients(raw: unknown): FdaActiveIngredient[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((entry) => {
    const item = entry as { name?: unknown; strength?: unknown };
    return { name: text(item.name), strength: text(item.strength) };
  });
}

function metaTotal(meta: OpenFdaMeta | undefined, length: number): number {
  const total = meta?.results?.total;
  return typeof total === "number" && Number.isFinite(total) ? total : length;
}

/**
 * openFDA answers "no matches" with HTTP 404 and body `{error: {code: "NOT_FOUND"}}`.
 * Only that specific code is an empty result set; any other 404 (wrong base
 * path, proxy, blocked CDN, other API error) stays an error value.
 */
function emptyOnNotFound<T extends { query: string; results: unknown[] }>(
  envelope: Envelope<OpenFdaResponse<unknown>>,
  emptyData: T,
): Envelope<T> | null {
  if (!envelope.error || envelope.status !== 404) return null;
  if ((envelope.errorCode ?? "").toUpperCase() !== "NOT_FOUND") return null;
  return {
    data: emptyData,
    source: envelope.source,
    url: envelope.url,
    fetchedAt: envelope.fetchedAt,
    ...(envelope.urls ? { urls: envelope.urls } : {}),
  };
}

// ---------------------------------------------------------------------------
// Drugs@FDA
// ---------------------------------------------------------------------------

interface RawDrugsFdaProduct {
  product_number?: unknown;
  reference_drug?: unknown;
  brand_name?: unknown;
  active_ingredients?: unknown;
  dosage_form?: unknown;
  route?: unknown;
  marketing_status?: unknown;
  te_code?: unknown;
}

interface RawDrugsFdaSubmission {
  submission_type?: unknown;
  submission_number?: unknown;
  submission_status?: unknown;
  submission_status_date?: unknown;
  review_priority?: unknown;
  submission_class_code?: unknown;
}

interface RawDrugsFdaApplication {
  application_number?: unknown;
  sponsor_name?: unknown;
  submissions?: unknown;
  products?: unknown;
}

function normaliseSubmission(raw: unknown): DrugsFdaSubmission {
  const item = raw as RawDrugsFdaSubmission;
  return {
    type: text(item.submission_type),
    number: text(item.submission_number),
    status: text(item.submission_status),
    statusDate: formatFdaDate(item.submission_status_date),
    reviewPriority: typeof item.review_priority === "string" ? item.review_priority : null,
    classCode: typeof item.submission_class_code === "string" ? item.submission_class_code : null,
  };
}

function normaliseDrugsFdaProduct(raw: unknown): DrugsFdaProduct {
  const item = raw as RawDrugsFdaProduct;
  return {
    productNumber: text(item.product_number),
    brandName: text(item.brand_name),
    activeIngredients: activeIngredients(item.active_ingredients),
    dosageForm: text(item.dosage_form),
    route: text(item.route),
    marketingStatus: text(item.marketing_status),
    referenceDrug: isYes(item.reference_drug),
    teCode: typeof item.te_code === "string" ? item.te_code : null,
  };
}

function normaliseDrugsFdaApplication(raw: unknown): DrugsFdaApplication {
  const item = raw as RawDrugsFdaApplication;
  const submissions = Array.isArray(item.submissions) ? item.submissions.map(normaliseSubmission) : [];
  const products = Array.isArray(item.products) ? item.products.map(normaliseDrugsFdaProduct) : [];
  const approvalDates = submissions
    .filter((submission) => submission.status === "AP" && submission.statusDate)
    .map((submission) => submission.statusDate as string)
    .sort();
  return {
    applicationNumber: text(item.application_number),
    sponsorName: text(item.sponsor_name),
    submissions,
    approvalDate: approvalDates[0] ?? null,
    products,
  };
}

export function drugsFdaUrl(query: string, limit = 1000): string {
  const search = `products.active_ingredients.name:"${query}"`;
  return `${BASE}/drugsfda.json?search=${encodeURIComponent(search)}&limit=${limit}`;
}

/** Drugs@FDA applications whose products contain the active ingredient. */
export async function fetchDrugsFda(query: string, options: { limit?: number } = {}): Promise<Envelope<DrugsFdaData>> {
  const cleaned = cleanQuery(query);
  const url = drugsFdaUrl(cleaned, options.limit ?? 1000);
  if (!cleaned) return localErrorEnvelope<DrugsFdaData>(DRUGSFDA_SOURCE, url, "Enter a drug name or ingredient");
  const envelope = await fetchJson<OpenFdaResponse<RawDrugsFdaApplication>>(url, DRUGSFDA_SOURCE);
  const empty = emptyOnNotFound(envelope, { query: cleaned, total: 0, results: [], lastUpdated: null });
  if (empty) return empty as Envelope<DrugsFdaData>;
  if (envelope.error || !envelope.data) return { ...envelope, data: null };
  const rawResults = Array.isArray(envelope.data.results) ? envelope.data.results : [];
  const results = rawResults.map(normaliseDrugsFdaApplication);
  const total = metaTotal(envelope.data.meta, results.length);
  const data: DrugsFdaData = {
    query: cleaned,
    total,
    results,
    lastUpdated: envelope.data.meta?.last_updated ?? null,
  };
  return { ...envelope, data, ...(total > results.length ? { truncated: true, total } : {}) };
}

// ---------------------------------------------------------------------------
// NDC directory
// ---------------------------------------------------------------------------

interface RawNdcProduct {
  product_ndc?: unknown;
  generic_name?: unknown;
  brand_name?: unknown;
  labeler_name?: unknown;
  active_ingredients?: unknown;
  dosage_form?: unknown;
  marketing_category?: unknown;
  marketing_start_date?: unknown;
  marketing_end_date?: unknown;
  finished?: unknown;
  packaging?: unknown;
}

function normaliseNdcProduct(raw: unknown): NdcProduct {
  const item = raw as RawNdcProduct;
  const packaging = Array.isArray(item.packaging)
    ? item.packaging.map((entry) => {
        const pack = entry as { package_ndc?: unknown; description?: unknown; marketing_start_date?: unknown; sample?: unknown };
        return {
          packageNdc: text(pack.package_ndc),
          description: text(pack.description),
          marketingStartDate: formatFdaDate(pack.marketing_start_date),
          sample: pack.sample === true,
        };
      })
    : [];
  return {
    productNdc: text(item.product_ndc),
    genericName: text(item.generic_name),
    brandName: text(item.brand_name),
    labelerName: text(item.labeler_name),
    activeIngredients: activeIngredients(item.active_ingredients),
    dosageForm: typeof item.dosage_form === "string" ? item.dosage_form : null,
    marketingCategory: typeof item.marketing_category === "string" ? item.marketing_category : null,
    marketingStartDate: formatFdaDate(item.marketing_start_date),
    marketingEndDate: formatFdaDate(item.marketing_end_date),
    finished: item.finished !== false,
    packaging,
  };
}

export function ndcUrl(query: string, limit = 100): string {
  const search = `active_ingredients.name:"${query}"`;
  return `${BASE}/ndc.json?search=${encodeURIComponent(search)}&limit=${limit}`;
}

/** NDC listings (labelers, presentations, package NDCs) for an ingredient. */
export async function fetchNdc(query: string, options: { limit?: number } = {}): Promise<Envelope<NdcData>> {
  const cleaned = cleanQuery(query);
  const url = ndcUrl(cleaned, options.limit ?? 100);
  if (!cleaned) return localErrorEnvelope<NdcData>(NDC_SOURCE, url, "Enter a drug name or ingredient");
  const envelope = await fetchJson<OpenFdaResponse<RawNdcProduct>>(url, NDC_SOURCE);
  const empty = emptyOnNotFound(envelope, { query: cleaned, total: 0, results: [], lastUpdated: null });
  if (empty) return empty as Envelope<NdcData>;
  if (envelope.error || !envelope.data) return { ...envelope, data: null };
  const rawResults = Array.isArray(envelope.data.results) ? envelope.data.results : [];
  const results = rawResults.map(normaliseNdcProduct);
  const total = metaTotal(envelope.data.meta, results.length);
  const data: NdcData = {
    query: cleaned,
    total,
    results,
    lastUpdated: envelope.data.meta?.last_updated ?? null,
  };
  return { ...envelope, data, ...(total > results.length ? { truncated: true, total } : {}) };
}

// ---------------------------------------------------------------------------
// Orange Book
// ---------------------------------------------------------------------------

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

function normaliseOrangeBookProduct(raw: unknown): OrangeBookProduct {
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

function normaliseOrangeBookPatent(raw: unknown): OrangeBookPatent {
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

function normaliseOrangeBookExclusivity(raw: unknown): OrangeBookExclusivity {
  const item = raw as { exclusivity_code?: unknown; exclusivity_expiration_date?: unknown };
  return {
    code: text(item.exclusivity_code),
    expirationDate: formatFdaDate(item.exclusivity_expiration_date),
  };
}

function normaliseOrangeBookRecord(raw: unknown): OrangeBookRecord {
  const item = raw as RawOrangeBookRecord;
  const products = Array.isArray(item.products) ? item.products.map(normaliseOrangeBookProduct) : [];
  const patents = Array.isArray(item.patents) ? item.patents.map(normaliseOrangeBookPatent) : [];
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
    exclusivities: rawExclusivities.map(normaliseOrangeBookExclusivity),
  };
}

export function orangeBookUrl(query: string, limit = 1000): string {
  const search = `products.active_ingredients.name:"${query}"`;
  return `${BASE}/orangebook.json?search=${encodeURIComponent(search)}&limit=${limit}`;
}

/**
 * Orange Book records (RLD/RS flags, ANDA and NDA holders with approval dates,
 * patents with expiry/use codes, exclusivities) for an active ingredient.
 */
export async function fetchOrangeBook(query: string, options: { limit?: number } = {}): Promise<Envelope<OrangeBookData>> {
  const cleaned = cleanQuery(query);
  const url = orangeBookUrl(cleaned, options.limit ?? 1000);
  if (!cleaned) return localErrorEnvelope<OrangeBookData>(ORANGEBOOK_SOURCE, url, "Enter a drug name or ingredient");
  const envelope = await fetchJson<OpenFdaResponse<RawOrangeBookRecord>>(url, ORANGEBOOK_SOURCE);
  const empty = emptyOnNotFound(envelope, { query: cleaned, total: 0, results: [], lastUpdated: null });
  if (empty) return empty as Envelope<OrangeBookData>;
  if (envelope.error || !envelope.data) return { ...envelope, data: null };
  const rawResults = Array.isArray(envelope.data.results) ? envelope.data.results : [];
  const results = rawResults.map(normaliseOrangeBookRecord);
  const total = metaTotal(envelope.data.meta, results.length);
  const data: OrangeBookData = {
    query: cleaned,
    total,
    results,
    lastUpdated: envelope.data.meta?.last_updated ?? null,
  };
  return { ...envelope, data, ...(total > results.length ? { truncated: true, total } : {}) };
}
