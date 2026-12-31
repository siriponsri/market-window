// Shared monitor types. Reports are plain JSON stored in Cloudflare KV.

export type Frequency = "daily" | "weekly";

export interface WatchItem {
  id: string;
  /** Normalised ingredient name (RxNav IN name when resolved). */
  ingredient: string;
  rxcui: string | null;
  frequency: Frequency;
  /** 0 (Sunday) to 6 (Saturday) for weekly items; null for daily. */
  weekday: number | null;
  createdAt: string;
  expiresAt: string;
  lastRunAt: string | null;
  lastReportDate: string | null;
}

export type SourceKind = "official" | "web";

export interface SourceRef {
  url: string;
  label: string;
  kind: SourceKind;
}

export interface ReportItem {
  /** Thai text shown to the reader. */
  text: string;
  /** English companion text. */
  textEn: string;
  sources: SourceRef[];
}

export interface ReportSections {
  marketTrend: ReportItem[];
  patentTrend: ReportItem[];
  summary: ReportItem[];
  nextActions: ReportItem[];
}

export interface ProviderUse {
  provider: string;
  model: string;
}

export interface OfficialSource {
  url: string;
  label: string;
}

export interface SnapshotOrangeBook {
  total: number;
  rld: { brandName: string; application: string; sponsorName: string; strengths: string[] } | null;
  patents: Array<{
    patentNumber: string;
    expirationDate: string | null;
    drugSubstance: boolean;
    drugProduct: boolean;
    useCodes: string[];
  }>;
  exclusivities: Array<{ code: string; expirationDate: string | null }>;
  andaHolders: Array<{
    application: string;
    applicationNumber: string;
    sponsorName: string;
    approvalDate: string | null;
    strengths: string[];
  }>;
  approvedAndaHolderCount: number;
}

export interface SnapshotTrials {
  total: number;
  recruitingCount: number | null;
  studies: Array<{
    nctId: string;
    title: string;
    status: string;
    sponsor: string | null;
    startDate: string | null;
    completionDate: string | null;
  }>;
}

export interface SnapshotNhs {
  latestPeriod: string | null;
  isProvisional: boolean;
  months: Array<{ period: string; total: number }>;
  topVmps: Array<{
    snomedCode: string;
    name: string;
    unitName: string;
    latestPeriod: string;
    latestQuantity: number;
    changePct: number | null;
  }>;
}

export interface SnapshotEgpProject {
  projectId: string;
  projectName: string;
  buyer: string;
  transactionDate: string | null;
  agreedPriceThb: number | null;
  status: string;
  winners: string[];
  contractNos: string[];
}

export interface SnapshotEgp {
  total: number;
  returned: number;
  projects: SnapshotEgpProject[];
}

export interface SnapshotThaiPrice {
  id: string;
  nameEn: string;
  strength: string;
  dosageForm: string;
  unit: string;
  priceThb: number | null;
  match: string;
  rank: number;
}

export interface MonitorSnapshot {
  fetchedAt: string;
  query: string;
  orangeBook: SnapshotOrangeBook | null;
  trials: SnapshotTrials | null;
  nhs: SnapshotNhs | null;
  egp: SnapshotEgp | null;
  thaiPrice: SnapshotThaiPrice[];
  /** Official source links the writer may cite (kind "official"). */
  officialSources: OfficialSource[];
  /** Per-source fetch problems; the run still proceeds with what succeeded. */
  errors: string[];
}

export interface SnapshotDiff {
  hasPrevious: boolean;
  previousFetchedAt: string | null;
  newPatents: Array<{ patentNumber: string; expirationDate: string | null }>;
  newExclusivities: Array<{ code: string; expirationDate: string | null }>;
  expiringWithin24Months: Array<{
    kind: "patent" | "exclusivity";
    label: string;
    expirationDate: string;
    monthsLeft: number;
  }>;
  newAndaApprovals: Array<{ application: string; sponsorName: string; approvalDate: string | null }>;
  newTrials: Array<{ nctId: string; title: string; status: string }>;
  closedTrials: Array<{ nctId: string; title: string; previousStatus: string; status: string }>;
  nhsVolumeChange: {
    latestPeriod: string;
    previousPeriod: string;
    latestTotal: number;
    previousTotal: number;
    changePct: number;
  } | null;
  newEgpAwards: Array<{
    projectId: string;
    projectName: string;
    buyer: string;
    transactionDate: string | null;
    agreedPriceThb: number | null;
    winners: string[];
    contractNos: string[];
    newContractNos: string[];
  }>;
  thaiPrice: SnapshotThaiPrice[];
}

export interface MonitorReport {
  id: string;
  ingredient: string;
  date: string;
  generatedAt: string;
  providers: {
    research: ProviderUse | null;
    writer: ProviderUse | null;
  };
  callCount: number;
  droppedCount: number;
  skipped: boolean;
  skipReason?: string;
  sections: ReportSections;
  diff: SnapshotDiff;
  snapshotFetchedAt: string | null;
  errors: string[];
}

export interface WatchLimits {
  maxActive: number;
  addPerIpPerDay: number;
  maxLlmCallsPerDay: number;
  ttlDays: number;
}
