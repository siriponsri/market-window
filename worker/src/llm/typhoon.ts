// Typhoon (OpenTyphoon) adapter.
// Docs (read 21 Dec 2026): https://docs.opentyphoon.ai/en/api-reference/
// OpenAI-compatible: POST https://api.opentyphoon.ai/v1/chat/completions,
// Authorization: Bearer <TYPHOON_API_KEY>, model parameter: `model`.
// No web-search tool is documented (only client-side tool calling), so this
// provider is writer-only; research() is not offered.

import { chatCompletion } from "./chat";
import type { CompleteRequest, LlmProvider } from "./types";

const CHAT_URL = "https://api.opentyphoon.ai/v1/chat/completions";

function headers(apiKey: string): Record<string, string> {
  return { authorization: `Bearer ${apiKey}` };
}

export function createTyphoonProvider(apiKey: string, model: string): LlmProvider {
  return {
    id: "typhoon",
    model,
    supportsResearch: false,
    async complete(req: CompleteRequest): Promise<string> {
      return chatCompletion({ provider: "typhoon", url: CHAT_URL, apiKey, headers, model }, req);
    },
  };
}
