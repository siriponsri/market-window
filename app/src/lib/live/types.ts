// Shared types for the live browser data layer (D121, LIVE-1).
// Every adapter resolves to an Envelope: errors are values, never thrown to the UI.

export interface Envelope<T> {
  /** Parsed payload, or null when the request failed. */
  data: T | null;
  /** Human-readable source label shown next to the request time. */
  source: string;
  /** Primary request URL (exact query link for the panel). */
  url: string;
  /** ISO timestamp (UTC) of when the payload was fetched. */
  fetchedAt: string;
  /** Present when the request failed or, for partial adapters, some calls failed. */
  error?: string;
  /** HTTP status of the last failed response, when there was one. */
  status?: number;
  /** Machine-readable error code from a failed response body (e.g. openFDA NOT_FOUND). */
  errorCode?: string;
  /** For HTTP 429: server-requested wait in seconds (capped at 60) for the UI notice. */
  retryAfterSeconds?: number;
  /** True when `data` holds only the first page of a larger result set. */
  truncated?: boolean;
  /** Full result count reported by the source (set with `truncated`). */
  total?: number;
  /** All request URLs made by a multi-request adapter (exact links for transparency). */
  urls?: string[];
}

// ---------------------------------------------------------------------------
// RxNav (NLM)
// ---------------------------------------------------------------------------

export interface RxNavCandidate {
  name: string;
  rxcui: string;
  score: number | null;
  rank: number | null;
}

export interface RxNavIngredient {
  name: string;
  rxcui: string;
  tty: string;
}

export interface RxNavData {
  query: string;
  ingredient: RxNavIngredient | null;
  candidates: RxNavCandidate[];
}

// ---------------------------------------------------------------------------
// openFDA: Drugs@FDA, NDC and Orange Book
// ---------------------------------------------------------------------------

export interface FdaActiveIngredient {
  name: string;
  strength: string;
}

export interface DrugsFdaSubmission {
  type: string;
  number: string;
  status: string;
  statusDate: string | null;
  reviewPriority: string | null;
  classCode: string | null;
}

export interface DrugsFdaProduct {
  productNumber: string;
  brandName: string;
  activeIngredients: FdaActiveIngredient[];
  dosageForm: string;
  route: string;
  marketingStatus: string;
  referenceDrug: boolean;
  teCode: string | null;
}

export interface DrugsFdaApplication {
  applicationNumber: string;
  sponsorName: string;
  submissions: DrugsFdaSubmission[];
  /** Earliest approval (status AP) date in `YYYY-MM-DD` form, or null. */
  approvalDate: string | null;
  products: DrugsFdaProduct[];
}

export interface DrugsFdaData {
  query: string;
  total: number;
  results: DrugsFdaApplication[];
  lastUpdated: string | null;
}

export interface NdcPackage {
  packageNdc: string;
  description: string;
  marketingStartDate: string | null;
  sample: boolean;
}

export interface NdcProduct {
  productNdc: string;
  genericName: string;
  brandName: string;
  labelerName: string;
  activeIngredients: FdaActiveIngredient[];
  dosageForm: string | null;
  marketingCategory: string | null;
  marketingStartDate: string | null;
  marketingEndDate: string | null;
  finished: boolean;
  packaging: NdcPackage[];
}

export interface NdcData {
  query: string;
  total: number;
  results: NdcProduct[];
  lastUpdated: string | null;
}

export interface OrangeBookPatent {
  patentNumber: string;
  expirationDate: string | null;
  submissionDate: string | null;
  drugSubstanceFlag: boolean;
  drugProductFlag: boolean;
  useCode: string | null;
}

export interface OrangeBookExclusivity {
  code: string;
  expirationDate: string | null;
}

export interface OrangeBookProduct {
  productNumber: string;
  applicationNumber: string;
  applicationType: string;
  sponsorName: string;
  brandName: string;
  activeIngredients: FdaActiveIngredient[];
  dosageForm: string;
  route: string;
  marketingStatus: string;
  referenceListedDrug: boolean;
  referenceStandard: boolean;
  teCodes: string[];
}

export interface OrangeBookRecord {
  approvalDate: string | null;
  productNumber: string;
  products: OrangeBookProduct[];
  patents: OrangeBookPatent[];
  exclusivities: OrangeBookExclusivity[];
}

export interface OrangeBookData {
  query: string;
  total: number;
  results: OrangeBookRecord[];
  lastUpdated: string | null;
}

// ---------------------------------------------------------------------------
// ClinicalTrials.gov API v2
// ---------------------------------------------------------------------------

export interface TrialRecord {
  nctId: string;
  title: string;
  status: string;
  phases: string[];
  sponsor: string | null;
  startDate: string | null;
  completionDate: string | null;
  lastUpdatePostDate: string | null;
  url: string;
}

export interface TrialsData {
  query: string;
  studies: TrialRecord[];
  total: number;
  /** Recruiting studies across the whole query. Null when only one page is loaded and the count failed. */
  recruitingTotal?: number | null;
  nextPageToken: string | null;
}

// ---------------------------------------------------------------------------
// NHS England SCMD (NHSBSA CKAN datastore)
// ---------------------------------------------------------------------------

export interface ScmdPoint {
  /** Calendar month `YYYY-MM`. */
  period: string;
  /** Positive issue quantity summed across all England providers for the month. */
  value: number;
}

export interface ScmdVmp {
  snomedCode: string;
  name: string;
  unitName: string;
  series: ScmdPoint[];
  totalQuantity: number;
}

export interface ScmdData {
  query: string;
  /** Latest month present in the data source (whether or not it matched). */
  latestPeriod: string | null;
  /** True when the latest month comes from the provisional SCMD publication. */
  isProvisional: boolean;
  /** Months actually queried and returned, ascending `YYYY-MM`. */
  months: string[];
  /** Months sourced from the provisional publication. */
  provisionalMonths: string[];
  vmps: ScmdVmp[];
}

// ---------------------------------------------------------------------------
// Raw CKAN envelopes (internal)
// ---------------------------------------------------------------------------

export interface CkanPackageResource {
  id: string;
  name: string;
  package_id?: string;
  datastore_active?: boolean | string;
}

export interface CkanPackageResult {
  id: string;
  name: string;
  title?: string;
  license_title?: string;
  metadata_modified?: string;
  resources: CkanPackageResource[];
}

export interface CkanPackageResponse {
  success?: boolean;
  result?: CkanPackageResult;
  error?: { message?: string };
}
