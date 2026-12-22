// Provider-agnostic LLM interface for the Monitor research and writer steps.
// Keys come only from Worker env secrets and are never returned, logged or
// placed in errors. Each provider adapter maps these calls onto its own API.

export type ProviderId =
  | "typhoon"
  | "thaillm"
  | "gemini"
  | "openai"
  | "anthropic"
  | "xai"
  | "openrouter"
  | "opencode";

export const PROVIDER_IDS: readonly ProviderId[] = [
  "typhoon",
  "thaillm",
  "gemini",
  "openai",
  "anthropic",
  "xai",
  "openrouter",
  "opencode",
];

export interface LlmMessage {
  role: "user" | "assistant";
  content: string;
}

export interface CompleteRequest {
  system: string;
  messages: LlmMessage[];
  maxTokens?: number;
  signal?: AbortSignal;
  onCost?: (usd: number) => void;
}

export interface ResearchRequest {
  query: string;
  maxSources?: number;
  signal?: AbortSignal;
  onCost?: (usd: number) => void;
}

export interface ResearchSource {
  url: string;
  title: string;
}

export interface ResearchResult {
  text: string;
  sources: ResearchSource[];
}

export interface LlmProvider {
  readonly id: ProviderId;
  readonly model: string;
  /** True when the provider has a documented web-search capability we call in research(). */
  readonly supportsResearch: boolean;
  complete(req: CompleteRequest): Promise<string>;
  research?(req: ResearchRequest): Promise<ResearchResult>;
}

export type LlmErrorCode =
  | "LLM_NOT_CONFIGURED"
  | "LLM_UNKNOWN_PROVIDER"
  | "LLM_NO_WEB_SEARCH"
  | "LLM_NETWORK_ERROR"
  | "LLM_AUTH_FAILED"
  | "LLM_RATE_LIMITED"
  | "LLM_UPSTREAM_ERROR"
  | "LLM_BAD_RESPONSE";

/** Safe error: carries only provider id, code and HTTP status, never a key or upstream body. */
export class LlmError extends Error {
  readonly provider: ProviderId | "unknown";
  readonly code: LlmErrorCode;
  readonly status?: number;

  constructor(provider: ProviderId | "unknown", code: LlmErrorCode, message: string, status?: number) {
    super(message);
    this.name = "LlmError";
    this.provider = provider;
    this.code = code;
    if (status !== undefined) this.status = status;
  }
}

export type LlmEnvKey =
  | "TYPHOON_API_KEY"
  | "THAILLM_API_KEY"
  | "GEMINI_API_KEY"
  | "OPENAI_API_KEY"
  | "ANTHROPIC_API_KEY"
  | "XAI_API_KEY"
  | "OPENROUTER_API_KEY"
  | "OPENCODE_API_KEY";

export const PROVIDER_KEY_ENV: Record<ProviderId, LlmEnvKey> = {
  typhoon: "TYPHOON_API_KEY",
  thaillm: "THAILLM_API_KEY",
  gemini: "GEMINI_API_KEY",
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  xai: "XAI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  opencode: "OPENCODE_API_KEY",
};

/** Providers whose official docs document a web-search mechanism for research(). */
export const RESEARCH_CAPABLE: Record<ProviderId, boolean> = {
  typhoon: false,
  thaillm: false,
  gemini: true,
  openai: true,
  anthropic: true,
  xai: true,
  openrouter: true,
  opencode: false,
};

export function parseProviderId(value: string | undefined): ProviderId | null {
  if (typeof value !== "string") return null;
  const normalised = value.trim().toLowerCase();
  return (PROVIDER_IDS as readonly string[]).includes(normalised) ? (normalised as ProviderId) : null;
}
