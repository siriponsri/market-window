// OpenRouter adapter.
// Docs (read 21 Dec 2026):
//   https://openrouter.ai/docs/api-reference/chat-completion
//   https://openrouter.ai/docs/guides/features/server-tools/web-search
// Auth: Authorization: Bearer <OPENROUTER_API_KEY>; model parameter: `model`.
// Web search: current docs use the server tool tools: [{ type: "openrouter:web_search" }]
// (the web plugin / `:online` suffix is documented as deprecated). Citations arrive as
// url_citation annotations on choices[0].message.annotations.

import { asRecord, asString, cleanSources, DEFAULT_MAX_TOKENS, chatMessages, postJson, readChatCompletionContent } from "./http";
import type { CompleteRequest, LlmProvider, ResearchRequest, ResearchResult } from "./types";

const CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";

function headers(apiKey: string): Record<string, string> {
  return { authorization: `Bearer ${apiKey}` };
}

export function createOpenRouterProvider(apiKey: string, model: string): LlmProvider {
  return {
    id: "openrouter",
    model,
    supportsResearch: true,
    async complete(req: CompleteRequest): Promise<string> {
      const body = {
        model,
        messages: chatMessages(req.system, req.messages),
        max_tokens: req.maxTokens ?? DEFAULT_MAX_TOKENS,
      };
      const payload = await postJson("openrouter", CHAT_URL, headers(apiKey), body, req.signal);
      return readChatCompletionContent("openrouter", payload);
    },
    async research(req: ResearchRequest): Promise<ResearchResult> {
      const maxSources = Math.max(1, Math.min(10, req.maxSources ?? 5));
      const body = {
        model,
        messages: [{ role: "user", content: req.query }],
        tools: [{ type: "openrouter:web_search" }],
        max_tokens: DEFAULT_MAX_TOKENS * 2,
      };
      const payload = await postJson("openrouter", CHAT_URL, headers(apiKey), body, req.signal);
      const text = readChatCompletionContent("openrouter", payload);
      const root = asRecord(payload);
      const choices = root && Array.isArray(root.choices) ? root.choices : [];
      const message = asRecord(asRecord(choices[0])?.message);
      const annotations = message && Array.isArray(message.annotations) ? message.annotations : [];
      const sources: Array<{ url: unknown; title: unknown }> = [];
      for (const annotation of annotations) {
        const entry = asRecord(annotation);
        if (!entry || entry.type !== "url_citation") continue;
        const nested = asRecord(entry.url_citation);
        sources.push({ url: entry.url ?? nested?.url, title: entry.title ?? nested?.title });
      }
      return { text, sources: cleanSources(sources, maxSources) };
    },
  };
}

// Exported for tests/README transparency: OpenRouter may answer without annotations.
export function openRouterText(payload: unknown): string {
  const root = asRecord(payload);
  const choices = root && Array.isArray(root.choices) ? root.choices : [];
  return asString(asRecord(asRecord(choices[0])?.message)?.content);
}
