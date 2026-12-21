// Google Gemini (Generative Language API) adapter.
// Docs (read 21 Dec 2026):
//   https://ai.google.dev/gemini-api/docs/text-generation
//   https://ai.google.dev/gemini-api/docs/google-search
// Auth header: x-goog-api-key; model is a URL path segment:
//   POST /v1beta/models/{model}:generateContent
// Web search: tools: [{ google_search: {} }]; sources arrive in
// candidates[0].groundingMetadata.groundingChunks[].web { uri, title }.

import { asRecord, asString, cleanSources, DEFAULT_MAX_TOKENS, postJson } from "./http";
import type { CompleteRequest, LlmProvider, ResearchRequest, ResearchResult } from "./types";
import { LlmError } from "./types";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

function endpoint(model: string): string {
  return `${BASE}/${encodeURIComponent(model)}:generateContent`;
}

function headers(apiKey: string): Record<string, string> {
  return { "x-goog-api-key": apiKey };
}

interface GeminiPayload {
  text: string;
  sources: Array<{ url: unknown; title: unknown }>;
}

function readGeminiPayload(payload: unknown): GeminiPayload {
  const body = asRecord(payload);
  const candidates = body && Array.isArray(body.candidates) ? body.candidates : [];
  const candidate = asRecord(candidates[0]);
  const content = candidate ? asRecord(candidate.content) : null;
  const parts = content && Array.isArray(content.parts) ? content.parts : [];
  const text = parts
    .map((part) => asString(asRecord(part)?.text))
    .filter((part) => part.length > 0)
    .join("");
  if (!text) throw new LlmError("gemini", "LLM_BAD_RESPONSE", "gemini returned no text");
  const metadata = candidate ? asRecord(candidate.groundingMetadata) : null;
  const chunks = metadata && Array.isArray(metadata.groundingChunks) ? metadata.groundingChunks : [];
  const sources: Array<{ url: unknown; title: unknown }> = [];
  for (const chunk of chunks) {
    const web = asRecord(asRecord(chunk)?.web);
    if (web) sources.push({ url: web.uri, title: web.title });
  }
  return { text, sources };
}

export function createGeminiProvider(apiKey: string, model: string): LlmProvider {
  return {
    id: "gemini",
    model,
    supportsResearch: true,
    async complete(req: CompleteRequest): Promise<string> {
      const body = {
        system_instruction: { parts: [{ text: req.system }] },
        contents: req.messages.map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content }],
        })),
        generationConfig: { maxOutputTokens: req.maxTokens ?? DEFAULT_MAX_TOKENS },
      };
      const payload = await postJson("gemini", endpoint(model), headers(apiKey), body, req.signal);
      return readGeminiPayload(payload).text;
    },
    async research(req: ResearchRequest): Promise<ResearchResult> {
      const maxSources = Math.max(1, Math.min(10, req.maxSources ?? 5));
      const body = {
        contents: [{ role: "user", parts: [{ text: req.query }] }],
        tools: [{ google_search: {} }],
        generationConfig: { maxOutputTokens: DEFAULT_MAX_TOKENS * 2 },
      };
      const payload = await postJson("gemini", endpoint(model), headers(apiKey), body, req.signal);
      const parsed = readGeminiPayload(payload);
      return { text: parsed.text, sources: cleanSources(parsed.sources, maxSources) };
    },
  };
}
