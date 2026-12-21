// Provider registry and env-based configuration for the Monitor agent.
// Config is env-only:
//   REPORT_RESEARCH_PROVIDER, REPORT_RESEARCH_MODEL  (must support web research)
//   REPORT_WRITER_PROVIDER,   REPORT_WRITER_MODEL
// Secrets: OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, XAI_API_KEY,
// OPENROUTER_API_KEY, TYPHOON_API_KEY, THAILLM_API_KEY, OPENCODE_API_KEY.

import type { WorkerEnv } from "../types";
import { createAnthropicProvider } from "./anthropic";
import { createGeminiProvider } from "./gemini";
import { createOpenAiProvider } from "./openai";
import { createOpenCodeZenProvider } from "./opencode";
import { createOpenRouterProvider } from "./openrouter";
import { createThaiLlmProvider } from "./thaillm";
import { createTyphoonProvider } from "./typhoon";
import { createXaiProvider } from "./xai";
import {
  LlmError,
  PROVIDER_IDS,
  PROVIDER_KEY_ENV,
  RESEARCH_CAPABLE,
  parseProviderId,
  type LlmProvider,
  type ProviderId,
} from "./types";

export * from "./types";

export function configuredKey(env: WorkerEnv, id: ProviderId): string {
  const key = env[PROVIDER_KEY_ENV[id]];
  return typeof key === "string" ? key.trim() : "";
}

/** Build one provider from env secret + explicit model. Never logs or returns the key. */
export function createProvider(id: ProviderId, model: string, env: WorkerEnv): LlmProvider {
  const apiKey = configuredKey(env, id);
  if (!apiKey) {
    throw new LlmError(id, "LLM_NOT_CONFIGURED", `${id} API key is not configured`);
  }
  const cleanModel = model.trim();
  if (!cleanModel) {
    throw new LlmError(id, "LLM_NOT_CONFIGURED", `${id} model is not configured`);
  }
  switch (id) {
    case "typhoon":
      return createTyphoonProvider(apiKey, cleanModel);
    case "thaillm":
      return createThaiLlmProvider(apiKey, cleanModel, env.THAILLM_BASE_URL);
    case "gemini":
      return createGeminiProvider(apiKey, cleanModel);
    case "openai":
      return createOpenAiProvider(apiKey, cleanModel);
    case "anthropic":
      return createAnthropicProvider(apiKey, cleanModel);
    case "xai":
      return createXaiProvider(apiKey, cleanModel);
    case "openrouter":
      return createOpenRouterProvider(apiKey, cleanModel);
    case "opencode":
      return createOpenCodeZenProvider(apiKey, cleanModel);
  }
}

export interface ConfiguredProvider {
  provider: LlmProvider;
  providerId: ProviderId;
  model: string;
  keyEnv: string;
}

export type ProviderRole = "research" | "writer";

/** Resolve REPORT_RESEARCH_* or REPORT_WRITER_* from env. */
export function configuredProvider(role: ProviderRole, env: WorkerEnv): ConfiguredProvider {
  const rawId = role === "research" ? env.REPORT_RESEARCH_PROVIDER : env.REPORT_WRITER_PROVIDER;
  const rawModel = role === "research" ? env.REPORT_RESEARCH_MODEL : env.REPORT_WRITER_MODEL;
  const providerId = parseProviderId(rawId);
  if (!providerId) {
    throw new LlmError("unknown", "LLM_UNKNOWN_PROVIDER", `Report ${role} provider is not a known provider id`);
  }
  const provider = createProvider(providerId, typeof rawModel === "string" ? rawModel : "", env);
  if (role === "research" && (!RESEARCH_CAPABLE[providerId] || typeof provider.research !== "function")) {
    throw new LlmError(providerId, "LLM_NO_WEB_SEARCH", `${providerId} does not offer documented web research`);
  }
  return { provider, providerId, model: provider.model, keyEnv: PROVIDER_KEY_ENV[providerId] };
}

/** Safe public summary for reports/UI (never includes keys). */
export function providerInfo(provider: LlmProvider): { provider: ProviderId; model: string } {
  return { provider: provider.id, model: provider.model };
}

export { PROVIDER_IDS, PROVIDER_KEY_ENV, RESEARCH_CAPABLE };
