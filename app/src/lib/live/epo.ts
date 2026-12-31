// Patent text via the Market Window live API Worker (LIVE-3a / LIVE-3e).
// Family data stays on /api/epo/family; claims and description use the
// provider-neutral /api/patent routes (Lens.org when configured, else EPO).
// Credentials live only on the Worker. When VITE_MW_API_BASE is unset (for
// example in the offline desktop bundle) every call resolves to an error
// envelope instead of throwing or fetching.

import { fetchJson, localErrorEnvelope } from "./fetcher";
import type { Envelope } from "./types";

export const EPO_SOURCE = "EPO OPS (Market Window API)";
export const EPO_NOT_CONFIGURED = "patent text service not configured";

export interface EpoFamilyMember {
  country: string;
  number: string;
  kind: string;
  publicationDate: string | null;
  title: string | null;
}

export interface EpoFamilyData {
  requested: string;
  members: EpoFamilyMember[];
}

export interface EpoTextData {
  requested: string;
  used: string;
  usedReason: string;
  kind: "claims" | "description";
  paragraphs: string[];
  text: string;
  claimCount?: number;
}

export type EpoTextKind = "claims" | "description";
export type EpoRoute = "family" | EpoTextKind;

function apiBase(): string {
  const raw = import.meta.env.VITE_MW_API_BASE;
  if (typeof raw !== "string") return "";
  return raw.trim().replace(/\/+$/, "");
}

function epoUrl(route: EpoRoute, pub: string): { base: string; path: string; url: string } {
  const base = apiBase();
  const service = route === "family" ? "epo" : "patent";
  const path = `/api/${service}/${route}/${encodeURIComponent(pub.trim())}`;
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

async function requestEpo<T>(route: EpoRoute, pub: string): Promise<Envelope<T>> {
  const { base, url } = epoUrl(route, pub);
  if (!base) {
    return localErrorEnvelope<T>(EPO_SOURCE, url, EPO_NOT_CONFIGURED);
  }
  // fetchJson wraps the HTTP JSON body as `data`; the Worker already returns
  // the shared envelope, so unwrap it to keep one envelope instead of nested ones.
  const outer = await fetchJson<WorkerEnvelope<T>>(url, EPO_SOURCE);
  if (outer.error || !outer.data) {
    return outer as unknown as Envelope<T>;
  }
  const payload = outer.data;
  if (!isWorkerEnvelope(payload)) {
    return outer as unknown as Envelope<T>;
  }
  if (payload.error || payload.data === null) {
    return {
      ...outer,
      data: null,
      error: payload.error ?? outer.error ?? "Empty response from patent text service",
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

/** Simple family members for a publication number (e.g. "US8617595", "EP2821418B1"). */
export function getFamily(pub: string): Promise<Envelope<EpoFamilyData>> {
  return requestEpo<EpoFamilyData>("family", pub);
}

/** Claims text for a publication from the provider-neutral patent route. */
export function getClaims(pub: string): Promise<Envelope<EpoTextData>> {
  return requestEpo<EpoTextData>("claims", pub);
}

/** Description text for a publication from the provider-neutral patent route. */
export function getDescription(pub: string): Promise<Envelope<EpoTextData>> {
  return requestEpo<EpoTextData>("description", pub);
}

/** Endpoint URL for display or tests (path-only when the API base is unset). */
export function epoRequestUrl(route: EpoRoute, pub: string): string {
  return epoUrl(route, pub).url;
}
