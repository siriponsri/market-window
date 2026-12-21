// ThaiLLM adapter. Status: UNVERIFIED endpoint/auth against official API docs
// (read 21 Dec 2026). The official platform is https://playground.thaillm.or.th/
// (sign-in required; the API reference is behind login). Public community examples
// show an OpenAI-compatible chat completions endpoint at
// https://api.thaillm.or.th/openthaigpt/v1/chat/completions with an `apikey`
// header. We send both `apikey` and Authorization: Bearer, and allow the base
// URL to be overridden with THAILLM_BASE_URL. No web-search tool is documented,
// so this provider is writer-only.

import { chatCompletion } from "./chat";
import type { CompleteRequest, LlmProvider } from "./types";

export const THAILLM_DEFAULT_BASE_URL = "https://api.thaillm.or.th/openthaigpt/v1";

function headers(apiKey: string): Record<string, string> {
  return { apikey: apiKey, authorization: `Bearer ${apiKey}` };
}

export function createThaiLlmProvider(apiKey: string, model: string, baseUrl?: string): LlmProvider {
  const base = (typeof baseUrl === "string" && baseUrl.trim() ? baseUrl.trim() : THAILLM_DEFAULT_BASE_URL).replace(/\/+$/, "");
  const url = `${base}/chat/completions`;
  return {
    id: "thaillm",
    model,
    supportsResearch: false,
    async complete(req: CompleteRequest): Promise<string> {
      return chatCompletion({ provider: "thaillm", url, apiKey, headers, model }, req);
    },
  };
}
