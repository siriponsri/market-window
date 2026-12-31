// xAI (Grok) adapter.
// Docs (read 21 Dec 2026):
//   https://docs.x.ai/docs/api-reference (chat completions, OpenAI-compatible)
//   https://docs.grok.com/developers/tools/web-search (Responses API web_search tool)
// Auth: Authorization: Bearer <XAI_API_KEY>; model parameter: `model`.
// Web search: POST /v1/responses with tools: [{ type: "web_search" }].

import { chatCompletion } from "./chat";
import { DEFAULT_MAX_TOKENS, parseResponsesPayload, postJson } from "./http";
import type { CompleteRequest, LlmProvider, ResearchRequest, ResearchResult } from "./types";

const CHAT_URL = "https://api.x.ai/v1/chat/completions";
const RESPONSES_URL = "https://api.x.ai/v1/responses";

function headers(apiKey: string): Record<string, string> {
  return { authorization: `Bearer ${apiKey}` };
}

export function createXaiProvider(apiKey: string, model: string): LlmProvider {
  return {
    id: "xai",
    model,
    supportsResearch: true,
    async complete(req: CompleteRequest): Promise<string> {
      return chatCompletion({ provider: "xai", url: CHAT_URL, apiKey, headers, model }, req);
    },
    async research(req: ResearchRequest): Promise<ResearchResult> {
      const maxSources = Math.max(1, Math.min(10, req.maxSources ?? 5));
      const body = {
        model,
        input: [{ role: "user", content: req.query }],
        tools: [{ type: "web_search" }],
        max_output_tokens: DEFAULT_MAX_TOKENS * 2,
      };
      const payload = await postJson("xai", RESPONSES_URL, headers(apiKey), body, req.signal);
      return parseResponsesPayload("xai", payload, maxSources);
    },
  };
}
