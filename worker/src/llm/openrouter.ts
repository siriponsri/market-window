// OpenRouter adapter.
// Docs (read 21 Dec 2026):
//   https://openrouter.ai/docs/api-reference/chat-completion
//   https://openrouter.ai/docs/guides/features/server-tools/web-search
// Auth: Authorization: Bearer <OPENROUTER_API_KEY>; model parameter: `model`.
// The one-shot web plugin bounds search execution to one search.

import { asRecord, asString, cleanSources, DEFAULT_MAX_TOKENS, chatMessages, postJson, readChatCompletionContent } from "./http";
import type { CompleteRequest, LlmProvider, ResearchRequest, ResearchResult } from "./types";

const CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
export const METERED_MODEL = "openai/gpt-4.1-mini";
export const WRITER_MAX_TOKENS = 2400;
const RESEARCH_MAX_TOKENS = DEFAULT_MAX_TOKENS * 2;
const SEARCH_MAX_RESULTS = 6;
const PRICE = { prompt: 0.40, completion: 1.60, request: 0 };
const CONTEXT_TOKENS = 1_047_576;
// Exa auto includes 10 results for $0.007. Allow margin for the search fee.
const SEARCH_NANO_USD = 15_000_000;

export function openRouterEstimate(model: string, research: boolean): number | null {
  if (model !== METERED_MODEL) return null;
  const output = research ? RESEARCH_MAX_TOKENS : WRITER_MAX_TOKENS;
  return Math.ceil((CONTEXT_TOKENS * PRICE.prompt + output * PRICE.completion) * 1000) +
    (research ? SEARCH_NANO_USD : 0);
}

function reportCost(payload: unknown, callback?: (usd: number) => void): void {
  const cost = asRecord(asRecord(payload)?.usage)?.cost;
  if (typeof cost === "number" && Number.isFinite(cost) && cost >= 0) callback?.(cost);
}

function headers(apiKey: string): Record<string, string> {
  return { authorization: `Bearer ${apiKey}` };
}

export function createOpenRouterProvider(apiKey: string, model: string): LlmProvider {
  const provider = model === METERED_MODEL
    ? { only: ["OpenAI"], allow_fallbacks: false, require_parameters: true, max_price: PRICE }
    : undefined;
  return {
    id: "openrouter",
    model,
    supportsResearch: true,
    async complete(req: CompleteRequest): Promise<string> {
      const body = {
        model,
        messages: chatMessages(req.system, req.messages),
        max_tokens: Math.min(req.maxTokens ?? DEFAULT_MAX_TOKENS, WRITER_MAX_TOKENS),
        plugins: [{ id: "web", enabled: false }],
        provider,
      };
      const payload = await postJson("openrouter", CHAT_URL, headers(apiKey), body, req.signal);
      const text = readChatCompletionContent("openrouter", payload);
      reportCost(payload, req.onCost);
      return text;
    },
    async research(req: ResearchRequest): Promise<ResearchResult> {
      const maxSources = Math.max(1, Math.min(SEARCH_MAX_RESULTS, req.maxSources ?? 5));
      const body = {
        model,
        messages: [{ role: "user", content: req.query }],
        plugins: [{ id: "web", engine: "exa", mode: "auto", max_results: maxSources }],
        max_tokens: RESEARCH_MAX_TOKENS,
        provider,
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
      reportCost(payload, req.onCost);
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
