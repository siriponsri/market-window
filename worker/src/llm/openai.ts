// OpenAI adapter.
// Docs (read 21 Dec 2026):
//   Chat Completions: https://platform.openai.com/docs/api-reference/chat
//   Responses API + web search tool: https://platform.openai.com/docs/guides/tools-web-search
//   Auth: Authorization: Bearer <OPENAI_API_KEY>; model parameter: `model`.
// Web search: POST /v1/responses with tools: [{ type: "web_search" }];
// citations arrive as url_citation annotations on output_text content parts.

import { chatCompletion } from "./chat";
import { DEFAULT_MAX_TOKENS, parseResponsesPayload, postJson } from "./http";
import type { CompleteRequest, LlmProvider, ResearchRequest, ResearchResult } from "./types";

const CHAT_URL = "https://api.openai.com/v1/chat/completions";
const RESPONSES_URL = "https://api.openai.com/v1/responses";

function headers(apiKey: string): Record<string, string> {
  return { authorization: `Bearer ${apiKey}` };
}

export function createOpenAiProvider(apiKey: string, model: string): LlmProvider {
  return {
    id: "openai",
    model,
    supportsResearch: true,
    async complete(req: CompleteRequest): Promise<string> {
      return chatCompletion({ provider: "openai", url: CHAT_URL, apiKey, headers, model }, req);
    },
    async research(req: ResearchRequest): Promise<ResearchResult> {
      const maxSources = Math.max(1, Math.min(10, req.maxSources ?? 5));
      const body = {
        model,
        input: [{ role: "user", content: req.query }],
        tools: [{ type: "web_search" }],
        max_output_tokens: DEFAULT_MAX_TOKENS * 2,
      };
      const payload = await postJson("openai", RESPONSES_URL, headers(apiKey), body, req.signal);
      return parseResponsesPayload("openai", payload, maxSources);
    },
  };
}
