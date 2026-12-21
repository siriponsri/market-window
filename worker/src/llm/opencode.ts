// OpenCode Zen adapter.
// Docs (read 21 Dec 2026): https://opencode.ai/docs/zen/
// Base URL https://opencode.ai/zen/v1, Authorization: Bearer <OPENCODE_API_KEY>.
// Models routed to the OpenAI-compatible chat completions surface use
// POST /v1/chat/completions with model parameter `model`. Zen documents no
// web-search tool, so this provider is writer-only.

import { chatCompletion } from "./chat";
import type { CompleteRequest, LlmProvider } from "./types";

const CHAT_URL = "https://opencode.ai/zen/v1/chat/completions";

function headers(apiKey: string): Record<string, string> {
  return { authorization: `Bearer ${apiKey}` };
}

export function createOpenCodeZenProvider(apiKey: string, model: string): LlmProvider {
  return {
    id: "opencode",
    model,
    supportsResearch: false,
    async complete(req: CompleteRequest): Promise<string> {
      return chatCompletion({ provider: "opencode", url: CHAT_URL, apiKey, headers, model }, req);
    },
  };
}
