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

/** Minimal structural subset of the Cloudflare KV binding used by the monitor. */
export interface KvStore {
  get(key: string, options?: { type?: "text" }): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
  list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<{
    keys: Array<{ name: string }>;
    list_complete: boolean;
    cursor?: string;
  }>;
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
  /** Monitor: KV namespace binding (created by Main; placeholder id in wrangler.toml). */
  MONITOR_PAID_RUNS_ENABLED?: string;
  MONITOR_KV?: KvStore;
  MONITOR_LEDGER?: import("./monitor/ledger").LedgerBinding;
  MONITOR_MAX_USD_TOTAL?: string;
  /** Manual run route guard: Authorization: Bearer <ADMIN_TOKEN>. */
  ADMIN_TOKEN?: string;
  MONITOR_MAX_ACTIVE?: string;
  MONITOR_ADD_PER_IP_PER_DAY?: string;
  MONITOR_MAX_LLM_CALLS_PER_DAY?: string;
  MONITOR_TTL_DAYS?: string;
  REPORT_RESEARCH_PROVIDER?: string;
  REPORT_RESEARCH_MODEL?: string;
  REPORT_WRITER_PROVIDER?: string;
  REPORT_WRITER_MODEL?: string;
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  GEMINI_API_KEY?: string;
  XAI_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  TYPHOON_API_KEY?: string;
  THAILLM_API_KEY?: string;
  OPENCODE_API_KEY?: string;
  THAILLM_BASE_URL?: string;
}
