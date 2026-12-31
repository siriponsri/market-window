// Anthropic (Claude) Messages API adapter.
// Docs (read 21 Dec 2026):
//   https://platform.claude.com/docs/en/api/messages
//   https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
// Auth: x-api-key + anthropic-version: 2023-06-01; model parameter: `model`.
// Web search: tools: [{ type: "web_search_20250305", name: "web_search", max_uses }];
// sources arrive in text block `citations[]` and web_search_tool_result blocks.

import { DEFAULT_MAX_TOKENS, asRecord, asString, cleanSources, postJson } from "./http";
import type { CompleteRequest, LlmProvider, ProviderId, ResearchRequest, ResearchResult } from "./types";
import { LlmError } from "./types";

const MESSAGES_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";

function headers(apiKey: string): Record<string, string> {
  return { "x-api-key": apiKey, "anthropic-version": ANTHROPIC_VERSION };
}

function readAnthropicPayload(provider: ProviderId, payload: unknown): { text: string; sources: Array<{ url: unknown; title: unknown }> } {
  const body = asRecord(payload);
  const content = body && Array.isArray(body.content) ? body.content : null;
  if (!content) throw new LlmError(provider, "LLM_BAD_RESPONSE", `${provider} returned no content`);
  const texts: string[] = [];
  const sources: Array<{ url: unknown; title: unknown }> = [];
  for (const block of content) {
    const entry = asRecord(block);
    if (!entry) continue;
    if (entry.type === "text") {
      const text = asString(entry.text);
      if (text) texts.push(text);
      const citations = Array.isArray(entry.citations) ? entry.citations : [];
      for (const citation of citations) {
        const cite = asRecord(citation);
        if (cite) sources.push({ url: cite.url, title: cite.title });
      }
    } else if (entry.type === "web_search_tool_result") {
      const results = Array.isArray(entry.content) ? entry.content : [];
      for (const result of results) {
        const item = asRecord(result);
        if (item && item.type === "web_search_result") {
          sources.push({ url: item.url, title: item.title });
        }
      }
    }
  }
  const text = texts.join("\n").trim();
  if (!text) throw new LlmError(provider, "LLM_BAD_RESPONSE", `${provider} returned no text`);
  return { text, sources };
}

export function createAnthropicProvider(apiKey: string, model: string): LlmProvider {
  return {
    id: "anthropic",
    model,
    supportsResearch: true,
    async complete(req: CompleteRequest): Promise<string> {
      const body = {
        model,
        max_tokens: req.maxTokens ?? DEFAULT_MAX_TOKENS,
        system: req.system,
        messages: req.messages.map((message) => ({ role: message.role, content: message.content })),
      };
      const payload = await postJson("anthropic", MESSAGES_URL, headers(apiKey), body, req.signal);
      return readAnthropicPayload("anthropic", payload).text;
    },
    async research(req: ResearchRequest): Promise<ResearchResult> {
      const maxUses = Math.max(1, Math.min(10, req.maxSources ?? 5));
      const body = {
        model,
        max_tokens: DEFAULT_MAX_TOKENS * 2,
        messages: [{ role: "user", content: req.query }],
        tools: [{ type: "web_search_20250305", name: "web_search", max_uses: maxUses }],
      };
      const payload = await postJson("anthropic", MESSAGES_URL, headers(apiKey), body, req.signal);
      const parsed = readAnthropicPayload("anthropic", payload);
      return { text: parsed.text, sources: cleanSources(parsed.sources, maxUses) };
    },
  };
}
