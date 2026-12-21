// Thai e-GP procurement awards via the Market Window live API Worker
// (LIVE-3d). The DGA Open Government Data API key lives only on the Worker.
// When VITE_MW_API_BASE is unset (for example in the offline desktop bundle)
// every call resolves to an error envelope instead of throwing or fetching.

import { fetchJson, localErrorEnvelope } from "./fetcher";
import type { Envelope } from "./types";

export const EGP_SOURCE = "Thai e-GP, DGA Open Government Data API (opend.data.go.th)";
export const EGP_NOT_CONFIGURED = "e-GP service not configured";

export interface EgpWinner {
  name: string;
  contractNo: string;
  contractDate: string | null;
  priceThb: number | null;
  status: string;
}

export interface EgpProject {
  projectId: string;
  projectName: string;
  projectType: string;
  buyer: string;
  buyerSub: string;
  method: string;
  /** ISO date YYYY-MM-DD, or null when absent or unparseable. */
  announceDate: string | null;
  /** ISO date YYYY-MM-DD, or null when absent or unparseable. */
  transactionDate: string | null;
  budgetThb: number | null;
  referencePriceThb: number | null;
  agreedPriceThb: number | null;
  status: string;
  province: string;
  winners: EgpWinner[];
}

export interface EgpYearSummary {
  year: number;
  total: number;
  returned: number;
  truncated: boolean;
}

export interface EgpData {
  query: string;
  years: number[];
  projects: EgpProject[];
  byYear: EgpYearSummary[];
  total: number;
  returned: number;
  truncated: boolean;
}

function apiBase(): string {
  const raw = import.meta.env.VITE_MW_API_BASE;
  if (typeof raw !== "string") return "";
  return raw.trim().replace(/\/+$/, "");
}

function egpUrl(q: string, years?: readonly number[]): { base: string; path: string; url: string } {
  const base = apiBase();
  const params = new URLSearchParams();
  params.set("q", q);
  if (years && years.length > 0) params.set("years", years.join(","));
  const path = `/api/egp/contracts?${params.toString()}`;
  return { base, path, url: base ? `${base}${path}` : path };
}

interface WorkerEnvelope<T> {
  data: T | null;
  source?: string;
  url?: string;
  fetchedAt?: string;
  error?: string;
  status?: number;
  errorCode?: string;
  retryAfterSeconds?: number;
  truncated?: boolean;
  total?: number;
  urls?: string[];
}

function isWorkerEnvelope(value: unknown): value is WorkerEnvelope<unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    "data" in value &&
    typeof (value as { source?: unknown }).source === "string"
  );
}

/**
 * Fetch Thai e-GP contract awards for a keyword. `years` is an optional list of
 * Buddhist fiscal years; when omitted the Worker uses the current and previous
 * Thai fiscal years.
 */
export async function getEgpContracts(q: string, years?: readonly number[]): Promise<Envelope<EgpData>> {
  const { base, url } = egpUrl(q, years);
  if (!base) {
    return localErrorEnvelope<EgpData>(EGP_SOURCE, url, EGP_NOT_CONFIGURED);
  }
  // fetchJson wraps the HTTP JSON body as `data`; the Worker already returns
  // the shared envelope, so unwrap it to keep one envelope instead of nested ones.
  const outer = await fetchJson<WorkerEnvelope<EgpData>>(url, EGP_SOURCE);
  if (outer.error || !outer.data) {
    return outer as unknown as Envelope<EgpData>;
  }
  const payload = outer.data;
  if (!isWorkerEnvelope(payload)) {
    return outer as unknown as Envelope<EgpData>;
  }
  if (payload.error || payload.data === null) {
    return {
      ...outer,
      data: null,
      error: payload.error ?? outer.error ?? "Empty response from e-GP service",
      ...(payload.source ? { source: payload.source } : {}),
      ...(payload.url ? { url: payload.url } : {}),
      ...(payload.fetchedAt ? { fetchedAt: payload.fetchedAt } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.errorCode ? { errorCode: payload.errorCode } : {}),
      ...(payload.retryAfterSeconds !== undefined ? { retryAfterSeconds: payload.retryAfterSeconds } : {}),
    };
  }
  return {
    ...outer,
    data: payload.data,
    source: payload.source ?? outer.source,
    url: payload.url ?? outer.url,
    fetchedAt: payload.fetchedAt ?? outer.fetchedAt,
    ...(payload.status !== undefined ? { status: payload.status } : {}),
    ...(payload.errorCode ? { errorCode: payload.errorCode } : {}),
    ...(payload.retryAfterSeconds !== undefined ? { retryAfterSeconds: payload.retryAfterSeconds } : {}),
    ...(payload.truncated !== undefined ? { truncated: payload.truncated } : {}),
    ...(payload.total !== undefined ? { total: payload.total } : {}),
    ...(payload.urls ? { urls: payload.urls } : {}),
  };
}

/** Endpoint URL for display or tests (path-only when the API base is unset). */
export function egpRequestUrl(q: string, years?: readonly number[]): string {
  return egpUrl(q, years).url;
}
