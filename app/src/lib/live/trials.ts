// ClinicalTrials.gov API v2: studies matching an intervention (drug) name.

import { fetchJson, localErrorEnvelope } from "./fetcher";
import type { Envelope, TrialRecord, TrialsData } from "./types";

export const TRIALS_SOURCE = "ClinicalTrials.gov (API v2)";
const BASE = "https://clinicaltrials.gov/api/v2/studies";
const FIELDS = "NCTId,BriefTitle,OverallStatus,Phase,LeadSponsorName,StartDate,CompletionDate,LastUpdatePostDate";

interface RawStudy {
  protocolSection?: {
    identificationModule?: { nctId?: string; briefTitle?: string };
    statusModule?: {
      overallStatus?: string;
      startDateStruct?: { date?: string };
      completionDateStruct?: { date?: string };
      lastUpdatePostDateStruct?: { date?: string };
    };
    sponsorCollaboratorsModule?: { leadSponsor?: { name?: string } };
    designModule?: { phases?: string[] };
  };
}

interface RawStudiesResponse {
  totalCount?: number;
  nextPageToken?: string;
  studies?: RawStudy[];
}

export function trialsUrl(query: string, pageSize = 50): string {
  const search = `query.intr=${encodeURIComponent(query)}&pageSize=${pageSize}&countTotal=true&fields=${encodeURIComponent(FIELDS)}`;
  return `${BASE}?${search}`;
}

export function recruitingCountUrl(query: string): string {
  return `${BASE}?query.intr=${encodeURIComponent(query)}&filter.overallStatus=RECRUITING&pageSize=1&countTotal=true&fields=NCTId`;
}

function isRecruiting(study: TrialRecord): boolean {
  return study.status.trim().toUpperCase() === "RECRUITING";
}

function normaliseStudy(raw: RawStudy): TrialRecord | null {
  const section = raw.protocolSection;
  const nctId = section?.identificationModule?.nctId?.trim();
  if (!nctId) return null;
  const status = section?.statusModule;
  return {
    nctId,
    title: section?.identificationModule?.briefTitle ?? "",
    status: status?.overallStatus ?? "",
    phases: Array.isArray(section?.designModule?.phases) ? section.designModule.phases : [],
    sponsor: section?.sponsorCollaboratorsModule?.leadSponsor?.name ?? null,
    startDate: status?.startDateStruct?.date ?? null,
    completionDate: status?.completionDateStruct?.date ?? null,
    lastUpdatePostDate: status?.lastUpdatePostDateStruct?.date ?? null,
    url: `https://clinicaltrials.gov/study/${nctId}`,
  };
}

/** Fetch studies whose intervention matches the drug name. */
export async function fetchTrials(query: string, options: { pageSize?: number } = {}): Promise<Envelope<TrialsData>> {
  const cleaned = query.trim().slice(0, 100);
  const requested = options.pageSize ?? 50;
  const pageSize = Math.min(1000, Math.max(1, Math.floor(Number.isFinite(requested) ? requested : 50)));
  const url = trialsUrl(cleaned, pageSize);
  if (!cleaned) return localErrorEnvelope<TrialsData>(TRIALS_SOURCE, url, "Enter a drug name");
  const envelope = await fetchJson<RawStudiesResponse>(url, TRIALS_SOURCE);
  if (envelope.error || !envelope.data) return { ...envelope, data: null };
  const rawStudies = Array.isArray(envelope.data.studies) ? envelope.data.studies : [];
  const studies = rawStudies.map(normaliseStudy).filter((study): study is TrialRecord => study !== null);
  const total = typeof envelope.data.totalCount === "number" && Number.isFinite(envelope.data.totalCount)
    ? envelope.data.totalCount
    : studies.length;
  // One page is only a sample of a common drug, so ask the registry for the full recruiting count.
  let recruitingTotal: number | null = studies.filter(isRecruiting).length;
  if (total > studies.length || envelope.data.nextPageToken) {
    const count = await fetchJson<RawStudiesResponse>(recruitingCountUrl(cleaned), TRIALS_SOURCE);
    const value = count.error ? undefined : count.data?.totalCount;
    recruitingTotal = typeof value === "number" && Number.isFinite(value) ? value : null;
  }
  const data: TrialsData = {
    query: cleaned,
    studies,
    total,
    recruitingTotal,
    nextPageToken: envelope.data.nextPageToken ?? null,
  };
  return { ...envelope, data };
}
