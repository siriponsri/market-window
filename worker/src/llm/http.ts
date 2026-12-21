// Shared HTTP and parsing helpers for provider adapters.
// Errors never echo upstream response bodies, request headers or API keys.

import { LlmError, type ProviderId, type ResearchSource } from "./types";

const DEFAULT_TIMEOUT_MS = 30_000;

export const DEFAULT_MAX_TOKENS = 1024;

export function combineSignal(signal: AbortSignal | undefined, timeoutMs = DEFAULT_TIMEOUT_MS): AbortSignal | undefined {
  const timeout = typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
    ? AbortSignal.timeout(timeoutMs)
    : undefined;
  if (signal && timeout) return AbortSignal.any([signal, timeout]);
  return signal ?? timeout;
}

export async function postJson(
  provider: ProviderId,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
): Promise<unknown> {
  const combined = combineSignal(signal);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      ...(combined ? { signal: combined } : {}),
    });
  } catch {
    // Do not forward the exception text: it can contain the request URL.
    throw new LlmError(provider, "LLM_NETWORK_ERROR", `${provider} request failed`);
  }

  if (!response.ok) {
    // Drain and drop the body: providers sometimes echo parts of the request.
    try {
      await response.text();
    } catch {
      // ignore
    }
    const status = response.status;
    if (status === 401 || status === 403) {
      throw new LlmError(provider, "LLM_AUTH_FAILED", `${provider} rejected the configured key`, status);
    }
    if (status === 429) {
      throw new LlmError(provider, "LLM_RATE_LIMITED", `${provider} rate limit reached`, status);
    }
    throw new LlmError(provider, "LLM_UPSTREAM_ERROR", `${provider} returned HTTP ${status}`, status);
  }

  try {
    return await response.json();
  } catch {
    throw new LlmError(provider, "LLM_BAD_RESPONSE", `${provider} returned an unreadable response`);
  }
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function readChatCompletionContent(provider: ProviderId, payload: unknown): string {
  const body = asRecord(payload);
  const choices = body && Array.isArray(body.choices) ? body.choices : [];
  const first = asRecord(choices[0]);
  const message = first ? asRecord(first.message) : null;
  if (!message) throw new LlmError(provider, "LLM_BAD_RESPONSE", `${provider} returned no message`);
  const content = message.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    const text = content
      .map((part) => asString(asRecord(part)?.text))
      .filter((part) => part.length > 0)
      .join("");
    if (text) return text;
  }
  throw new LlmError(provider, "LLM_BAD_RESPONSE", `${provider} returned no text`);
}

export function chatMessages(system: string, messages: Array<{ role: "user" | "assistant"; content: string }>) {
  return [{ role: "system", content: system }, ...messages.map((message) => ({ role: message.role, content: message.content }))];
}

/** Keep only absolute http(s) URLs and deduplicate by URL. */
export function cleanSources(items: Array<{ url?: unknown; title?: unknown; label?: unknown }>, max = 8): ResearchSource[] {
  const out: ResearchSource[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const url = asString(item.url).trim();
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) continue;
    } catch {
      continue;
    }
    if (seen.has(url)) continue;
    seen.add(url);
    const title = asString(item.title).trim() || asString(item.label).trim() || url;
    out.push({ url, title });
    if (out.length >= max) break;
  }
  return out;
}

/** Collect url_citation annotations from an OpenAI Responses style payload. */
export function parseResponsesPayload(
  provider: ProviderId,
  payload: unknown,
  maxSources: number,
): { text: string; sources: ResearchSource[] } {
  const body = asRecord(payload);
  if (!body) throw new LlmError(provider, "LLM_BAD_RESPONSE", `${provider} returned an unexpected response`);
  const texts: string[] = [];
  const sources: Array<{ url?: unknown; title?: unknown }> = [];
  if (typeof body.output_text === "string" && body.output_text) texts.push(body.output_text);
  const output = Array.isArray(body.output) ? body.output : [];
  for (const item of output) {
    const entry = asRecord(item);
    if (!entry) continue;
    if (entry.type === "message") {
      const content = Array.isArray(entry.content) ? entry.content : [];
      for (const part of content) {
        const piece = asRecord(part);
        if (!piece) continue;
        if (piece.type === "output_text" || piece.type === "text") {
          const text = asString(piece.text);
          if (text) texts.push(text);
          const annotations = Array.isArray(piece.annotations) ? piece.annotations : [];
          for (const annotation of annotations) {
            const ann = asRecord(annotation);
            if (!ann) continue;
            if (ann.type !== "url_citation") continue;
            const nested = asRecord(ann.url_citation);
            sources.push({ url: ann.url ?? nested?.url, title: ann.title ?? nested?.title });
          }
        }
      }
    }
  }
  const uniqueText = [...new Set(texts.filter((text) => text.length > 0))].join("\n");
  if (!uniqueText) throw new LlmError(provider, "LLM_BAD_RESPONSE", `${provider} returned no text`);
  return { text: uniqueText, sources: cleanSources(sources, maxSources) };
}
