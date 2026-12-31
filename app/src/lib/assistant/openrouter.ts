// Minimal OpenRouter client (LIVE-5). Only two endpoints are ever called:
//   GET  https://openrouter.ai/api/v1/models          (public, no key)
//   POST https://openrouter.ai/api/v1/chat/completions (Authorization header only)
// The key is never placed in a URL, never logged and never sent to another origin.
// Every failure is returned as a typed result, never thrown to the UI.

import { formatFactsForPrompt, type AssistantFact } from "./context.ts";

export const OPENROUTER_BASE = "https://openrouter.ai/api/v1";
export const MODELS_URL = `${OPENROUTER_BASE}/models`;
export const CHAT_URL = `${OPENROUTER_BASE}/chat/completions`;

/**
 * Preferred default models, cheapest and fastest first. The Main reviews this list;
 * the chooser takes the first id that listModels reports as available.
 */
export const PREFERRED_MODELS: readonly string[] = [
  // Checked against the public OpenRouter model list on 21 Dec 2026.
  "anthropic/claude-haiku-5.5",
  "deepseek/deepseek-v4.1-flash-1214",
  "z-ai/glm-5.3-flash",
  "qwen/qwen4-35b-a3b",
];

export const SYSTEM_PROMPT = [
  "You are an assistant inside Market Window, a decision-support tool for pharmaceutical market records.",
  "Answer only from the facts supplied in the user message. Do not use outside knowledge.",
  "Cite the facts you use with their ids in square brackets, for example [F1] or [F2][F3].",
  'If the facts do not answer the question, say exactly "not in the fetched record" and do not guess.',
  "Never give legal advice or a freedom-to-operate opinion. State that the answer is decision support only and that qualified counsel determines freedom to operate.",
  "Be brief and plain. Do not use markdown tables or HTML.",
].join(" ");

export type AssistantErrorKind =
  | "missing-key"
  | "missing-model"
  | "missing-question"
  | "bad-key"
  | "no-credit"
  | "rate-limit"
  | "network"
  | "aborted"
  | "bad-request"
  | "server"
  | "bad-response"
  | "models-unavailable";

export interface AssistantError {
  kind: AssistantErrorKind;
  status?: number;
  /** Seconds requested by a 429 Retry-After header, when present. */
  retryAfterSeconds?: number;
}

export interface ModelInfo {
  id: string;
  name: string;
  contextLength: number | null;
}

export type ModelsResult =
  | { ok: true; models: ModelInfo[] }
  | { ok: false; error: AssistantError };

export type AskResult =
  | { ok: true; answer: string; model: string }
  | { ok: false; error: AssistantError };

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>;

export interface AssistantRequestOptions {
  fetchImpl?: FetchImpl;
  signal?: AbortSignal;
}

export interface AskOptions extends AssistantRequestOptions {
  key: string;
  model: string;
  question: string;
  facts: AssistantFact[];
}

function resolveFetch(fetchImpl?: FetchImpl): FetchImpl {
  return fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.max(1, Math.ceil(seconds));
  const date = Date.parse(header);
  if (Number.isFinite(date)) return Math.max(1, Math.ceil((date - Date.now()) / 1000));
  return undefined;
}

function isAbort(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  return error instanceof Error && error.name === "AbortError";
}

function statusError(status: number, retryAfterSeconds?: number): AssistantError {
  if (status === 401) return { kind: "bad-key", status };
  if (status === 402) return { kind: "no-credit", status };
  if (status === 429) return { kind: "rate-limit", status, ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}) };
  if (status >= 500) return { kind: "server", status };
  return { kind: "bad-request", status };
}

/** Public model list. No Authorization header is sent. */
export async function listModels(options: AssistantRequestOptions = {}): Promise<ModelsResult> {
  const doFetch = resolveFetch(options.fetchImpl);
  try {
    const response = await doFetch(MODELS_URL, {
      method: "GET",
      headers: { accept: "application/json" },
      ...(options.signal ? { signal: options.signal } : {}),
    });
    if (options.signal?.aborted) return { ok: false, error: { kind: "aborted" } };
    if (!response.ok) {
      return { ok: false, error: statusError(response.status) };
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      return { ok: false, error: { kind: "bad-response", status: response.status } };
    }
    const rows = (body as { data?: unknown })?.data;
    if (!Array.isArray(rows)) return { ok: false, error: { kind: "bad-response", status: response.status } };
    const models: ModelInfo[] = [];
    for (const row of rows) {
      const entry = row as { id?: unknown; name?: unknown; context_length?: unknown };
      if (typeof entry?.id !== "string" || !entry.id.trim()) continue;
      models.push({
        id: entry.id.trim(),
        name: typeof entry.name === "string" && entry.name.trim() ? entry.name.trim() : entry.id.trim(),
        contextLength: typeof entry.context_length === "number" ? entry.context_length : null,
      });
    }
    return { ok: true, models };
  } catch (error) {
    if (isAbort(error, options.signal)) return { ok: false, error: { kind: "aborted" } };
    return { ok: false, error: { kind: "network" } };
  }
}

/** First preferred model that is available, else the first listed model. */
export function pickDefaultModel(models: ModelInfo[]): string | null {
  if (models.length === 0) return null;
  for (const preferred of PREFERRED_MODELS) {
    if (models.some((model) => model.id === preferred)) return preferred;
  }
  return models[0].id;
}

/** Ask the chosen model a question grounded in the supplied facts. */
export async function ask(options: AskOptions): Promise<AskResult> {
  const key = options.key.trim();
  const model = options.model.trim();
  const question = options.question.trim();
  if (!key) return { ok: false, error: { kind: "missing-key" } };
  if (!model) return { ok: false, error: { kind: "missing-model" } };
  if (!question) return { ok: false, error: { kind: "missing-question" } };

  const doFetch = resolveFetch(options.fetchImpl);
  const userContent = `Facts:\n${formatFactsForPrompt(options.facts)}\n\nQuestion: ${question}`;
  const body = {
    model,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userContent },
    ],
    temperature: 0.2,
    max_tokens: 700,
  };

  try {
    const response = await doFetch(CHAT_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
      ...(options.signal ? { signal: options.signal } : {}),
    });
    if (options.signal?.aborted) return { ok: false, error: { kind: "aborted" } };
    if (!response.ok) {
      const retryAfterSeconds = response.status === 429 ? parseRetryAfter(response.headers.get("retry-after")) : undefined;
      return { ok: false, error: statusError(response.status, retryAfterSeconds) };
    }
    let parsed: unknown;
    try {
      parsed = await response.json();
    } catch {
      return { ok: false, error: { kind: "bad-response", status: response.status } };
    }
    const payload = parsed as {
      model?: unknown;
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return { ok: false, error: { kind: "bad-response", status: response.status } };
    }
    return {
      ok: true,
      answer: content.trim(),
      model: typeof payload.model === "string" && payload.model.trim() ? payload.model.trim() : model,
    };
  } catch (error) {
    if (isAbort(error, options.signal)) return { ok: false, error: { kind: "aborted" } };
    return { ok: false, error: { kind: "network" } };
  }
}
