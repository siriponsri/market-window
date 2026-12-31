import { describe, expect, it } from "vitest";
import {
  CHAT_URL,
  MODELS_URL,
  PREFERRED_MODELS,
  SYSTEM_PROMPT,
  ask,
  listModels,
  pickDefaultModel,
} from "../../src/lib/assistant/openrouter.ts";
import type { AssistantFact } from "../../src/lib/assistant/context.ts";

const facts: AssistantFact[] = [
  {
    id: "F1",
    text: "Patent 1111111, expiry 2031-08-24.",
    source: "openFDA Orange Book",
    url: "https://api.fda.gov/drug/drugsfda.json?search=openfda.generic_name:metformin",
    fetchedAt: "2026-12-20T10:00:00.000Z",
  },
];

interface RecordedCall {
  url: string;
  init?: RequestInit;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}

function chatOk(content: string, model = "openai/gpt-4o-mini") {
  return jsonResponse({ model, choices: [{ message: { role: "assistant", content } }] });
}

describe("listModels", () => {
  it("calls the public models endpoint without an Authorization header", async () => {
    const calls: RecordedCall[] = [];
    const fetchImpl = async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return jsonResponse({
        data: [
          { id: "other/model", name: "Other Model", context_length: 8192 },
          { id: "openai/gpt-4o-mini", name: "GPT-4o mini", context_length: 128000 },
        ],
      });
    };
    const result = await listModels({ fetchImpl });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.models.map((model) => model.id)).toEqual(["other/model", "openai/gpt-4o-mini"]);
      expect(result.models[1].name).toBe("GPT-4o mini");
    }
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(MODELS_URL);
    expect(MODELS_URL).toBe("https://openrouter.ai/api/v1/models");
    const headers = new Headers(calls[0].init?.headers);
    expect(headers.has("authorization")).toBe(false);
  });

  it("handles network failure as a typed error", async () => {
    const result = await listModels({
      fetchImpl: async () => {
        throw new TypeError("offline");
      },
    });
    expect(result).toEqual({ ok: false, error: { kind: "network" } });
  });

  it("picks the first preferred available model, else the first listed", () => {
    const models = [
      { id: "zeta/model", name: "Zeta", contextLength: null },
      { id: PREFERRED_MODELS[1], name: "Preferred", contextLength: null },
      { id: PREFERRED_MODELS[0], name: "Most preferred", contextLength: null },
    ];
    expect(pickDefaultModel(models)).toBe(PREFERRED_MODELS[0]);
    expect(pickDefaultModel([models[0]])).toBe("zeta/model");
    expect(pickDefaultModel([])).toBeNull();
  });
});

describe("ask", () => {
  it("posts to the chat endpoint with the key only in the Authorization header", async () => {
    const calls: RecordedCall[] = [];
    const key = "sk-or-secret-key-123";
    const result = await ask({
      key,
      model: "openai/gpt-4o-mini",
      question: "When does patent 1111111 expire?",
      facts,
      fetchImpl: async (url, init) => {
        calls.push({ url, init });
        return chatOk("It expires on 24 August 2031 [F1].");
      },
    });
    expect(result).toEqual({ ok: true, answer: "It expires on 24 August 2031 [F1].", model: "openai/gpt-4o-mini" });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(CHAT_URL);
    expect(new URL(calls[0].url).origin).toBe("https://openrouter.ai");
    expect(calls[0].url).not.toContain(key);
    expect(calls[0].init?.method).toBe("POST");
    const headers = new Headers(calls[0].init?.headers);
    expect(headers.get("authorization")).toBe(`Bearer ${key}`);
    expect(headers.get("content-type")).toBe("application/json");
    const bodyText = String(calls[0].init?.body ?? "");
    expect(bodyText).not.toContain(key);
    const body = JSON.parse(bodyText);
    expect(body.model).toBe("openai/gpt-4o-mini");
    expect(body.messages[0]).toEqual({ role: "system", content: SYSTEM_PROMPT });
    expect(SYSTEM_PROMPT).toContain("Answer only from the facts");
    expect(SYSTEM_PROMPT).toContain("square brackets");
    expect(SYSTEM_PROMPT).toContain("not in the fetched record");
    expect(SYSTEM_PROMPT).toContain("Never give legal advice");
    expect(SYSTEM_PROMPT).toContain("decision support only");
    expect(body.messages[1].content).toContain("[F1] Patent 1111111, expiry 2031-08-24.");
    expect(body.messages[1].content).toContain("When does patent 1111111 expire?");
  });

  it("returns typed bad-key for 401 without retrying", async () => {
    let calls = 0;
    const result = await ask({
      key: "sk-or-bad",
      model: "m",
      question: "q",
      facts,
      fetchImpl: async () => {
        calls += 1;
        return jsonResponse({ error: { message: "No auth credentials found" } }, 401);
      },
    });
    expect(calls).toBe(1);
    expect(result).toEqual({ ok: false, error: { kind: "bad-key", status: 401 } });
  });

  it("returns typed no-credit for 402", async () => {
    const result = await ask({
      key: "sk-or-key",
      model: "m",
      question: "q",
      facts,
      fetchImpl: async () => jsonResponse({ error: { message: "Insufficient credits" } }, 402),
    });
    expect(result).toEqual({ ok: false, error: { kind: "no-credit", status: 402 } });
  });

  it("returns typed rate-limit for 429 with Retry-After seconds", async () => {
    const result = await ask({
      key: "sk-or-key",
      model: "m",
      question: "q",
      facts,
      fetchImpl: async () => jsonResponse({ error: { message: "Rate limit" } }, 429, { "retry-after": "30" }),
    });
    expect(result).toEqual({ ok: false, error: { kind: "rate-limit", status: 429, retryAfterSeconds: 30 } });
  });

  it("returns typed rate-limit for 429 without Retry-After", async () => {
    const result = await ask({
      key: "sk-or-key",
      model: "m",
      question: "q",
      facts,
      fetchImpl: async () => jsonResponse({ error: { message: "Rate limit" } }, 429),
    });
    expect(result).toEqual({ ok: false, error: { kind: "rate-limit", status: 429 } });
  });

  it("returns typed network error when fetch throws", async () => {
    const result = await ask({
      key: "sk-or-key",
      model: "m",
      question: "q",
      facts,
      fetchImpl: async () => {
        throw new TypeError("Failed to fetch");
      },
    });
    expect(result).toEqual({ ok: false, error: { kind: "network" } });
  });

  it("returns typed aborted when the signal aborts", async () => {
    const controller = new AbortController();
    const fetchImpl = (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
    const pending = ask({
      key: "sk-or-key",
      model: "m",
      question: "q",
      facts,
      signal: controller.signal,
      fetchImpl,
    });
    controller.abort();
    expect(await pending).toEqual({ ok: false, error: { kind: "aborted" } });
  });

  it("returns typed bad-response for unreadable or empty answers", async () => {
    const empty = await ask({
      key: "sk-or-key",
      model: "m",
      question: "q",
      facts,
      fetchImpl: async () => jsonResponse({ choices: [] }),
    });
    expect(empty).toEqual({ ok: false, error: { kind: "bad-response", status: 200 } });

    const notJson = await ask({
      key: "sk-or-key",
      model: "m",
      question: "q",
      facts,
      fetchImpl: async () => new Response("<html>oops</html>", { status: 200 }),
    });
    expect(notJson).toEqual({ ok: false, error: { kind: "bad-response", status: 200 } });
  });

  it("validates inputs before calling fetch", async () => {
    let called = false;
    const fetchImpl = async () => {
      called = true;
      return chatOk("x");
    };
    expect(await ask({ key: "  ", model: "m", question: "q", facts, fetchImpl })).toEqual({
      ok: false,
      error: { kind: "missing-key" },
    });
    expect(await ask({ key: "k", model: "", question: "q", facts, fetchImpl })).toEqual({
      ok: false,
      error: { kind: "missing-model" },
    });
    expect(await ask({ key: "k", model: "m", question: "  ", facts, fetchImpl })).toEqual({
      ok: false,
      error: { kind: "missing-question" },
    });
    expect(called).toBe(false);
  });
});
