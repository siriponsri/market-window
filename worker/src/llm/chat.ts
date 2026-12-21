// Shared OpenAI-compatible chat-completions call used by several adapters.

import { DEFAULT_MAX_TOKENS, chatMessages, postJson, readChatCompletionContent } from "./http";
import type { CompleteRequest, ProviderId } from "./types";

export interface ChatEndpoint {
  provider: ProviderId;
  url: string;
  apiKey: string;
  headers: (apiKey: string) => Record<string, string>;
  model: string;
}

export async function chatCompletion(endpoint: ChatEndpoint, req: CompleteRequest): Promise<string> {
  const body = {
    model: endpoint.model,
    messages: chatMessages(req.system, req.messages),
    max_tokens: req.maxTokens ?? DEFAULT_MAX_TOKENS,
  };
  const payload = await postJson(endpoint.provider, endpoint.url, endpoint.headers(endpoint.apiKey), body, req.signal);
  return readChatCompletionContent(endpoint.provider, payload);
}
