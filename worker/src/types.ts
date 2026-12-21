// Shared types for the Market Window live API Worker.
// Envelope matches app/src/lib/live/types.ts so the browser adapter can consume
// Worker responses unchanged.

export interface Envelope<T> {
  data: T | null;
  source: string;
  url: string;
  fetchedAt: string;
  error?: string;
  status?: number;
  errorCode?: string;
  retryAfterSeconds?: number;
  truncated?: boolean;
  total?: number;
  urls?: string[];
  /** Worker-only extras (ignored by the browser Envelope type). */
  cached?: boolean;
  epoThrottling?: string;
  epoQuotaUsed?: string;
}

export interface FamilyMember {
  country: string;
  number: string;
  kind: string;
  publicationDate: string | null;
  title: string | null;
}

export interface FamilyData {
  requested: string;
  members: FamilyMember[];
}

export interface FullTextData {
  requested: string;
  used: string;
  usedReason: string;
  kind: "claims" | "description";
  paragraphs: string[];
  text: string;
  claimCount?: number;
}

export interface WorkerEnv {
  LENS_API_TOKEN?: string;
  EPO_OPS_KEY?: string;
  EPO_OPS_SECRET?: string;
  OPEND_API_KEY?: string;
  ALLOWED_ORIGINS?: string;
  /** Test/local overrides for the per-IP fixed-window limiter. */
  RATE_LIMIT_MAX?: string;
  RATE_LIMIT_WINDOW_SECONDS?: string;
}
