import { afterEach, describe, expect, it, vi } from "vitest";
import {
  configuredProvider,
  createProvider,
  LlmError,
  PROVIDER_IDS,
  RESEARCH_CAPABLE,
  type LlmProvider,
  type ProviderId,
} from "../src/llm";
import { createAnthropicProvider } from "../src/llm/anthropic";
import { createGeminiProvider } from "../src/llm/gemini";
import { createOpenAiProvider } from "../src/llm/openai";
import { createOpenCodeZenProvider } from "../src/llm/opencode";
import { createOpenRouterProvider, METERED_MODEL } from "../src/llm/openrouter";
import { createThaiLlmProvider, THAILLM_DEFAULT_BASE_URL } from "../src/llm/thaillm";
import { createTyphoonProvider } from "../src/llm/typhoon";
import { createXaiProvider } from "../src/llm/xai";
import type { WorkerEnv } from "../src/types";

const SECRET = "test-provider-secret-key-123";

interface Captured {
  url: string;
  method: string;
  headers: Record<string, string>;
  bodyText: string;
}

function stubFetch(body: unknown, status = 200) {
  const calls: Captured[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    calls.push({ url, method: init?.method ?? "GET", headers, bodyText: typeof init?.body === "string" ? init.body : "" });
    const text = typeof body === "string" ? body : JSON.stringify(body);
    return new Response(text, { status, headers: { "content-type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

/** Snapshot the request shape without any credential header values. */
function requestShape(call: Captured) {
  return {
    url: call.url,
    method: call.method,
    headerNames: Object.keys(call.headers).sort(),
    body: JSON.parse(call.bodyText),
  };
}

function readError(error: unknown): LlmError {
  expect(error).toBeInstanceOf(LlmError);
  return error as LlmError;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("LLM provider adapters build documented requests", () => {
  const completeReq = { system: "sys", messages: [{ role: "user" as const, content: "hi" }], maxTokens: 256 };

  it("Typhoon uses OpenAI-compatible chat completions with Bearer auth", async () => {
    const { calls } = stubFetch({ choices: [{ message: { content: "สวัสดี" } }] });
    const provider = createTyphoonProvider(SECRET, "typhoon-v2.5-30b-a3b-instruct");
    expect(provider.id).toBe("typhoon");
    expect(provider.supportsResearch).toBe(false);
    expect(await provider.complete(completeReq)).toBe("สวัสดี");
    expect(calls).toHaveLength(1);
    expect(requestShape(calls[0])).toMatchSnapshot();
    expect(calls[0].headers.authorization).toBe(`Bearer ${SECRET}`);
  });

  it("ThaiLLM uses its endpoint with apikey and Bearer headers (UNVERIFIED docs)", async () => {
    const { calls } = stubFetch({ choices: [{ message: { content: "ตอบ" } }] });
    expect(THAILLM_DEFAULT_BASE_URL).toBe("https://api.thaillm.or.th/openthaigpt/v1");
    const provider = createThaiLlmProvider(SECRET, "thaillm-test");
    expect(await provider.complete(completeReq)).toBe("ตอบ");
    expect(requestShape(calls[0])).toMatchSnapshot();
    expect(calls[0].headers.apikey).toBe(SECRET);
    expect(calls[0].headers.authorization).toBe(`Bearer ${SECRET}`);
    // Base URL override through env is honoured.
    const { calls: overrideCalls } = stubFetch({ choices: [{ message: { content: "ok" } }] });
    const fromEnv = createProvider("thaillm", "m", { THAILLM_API_KEY: SECRET, THAILLM_BASE_URL: "https://thaillm.example.test/v1/" });
    await fromEnv.complete(completeReq);
    expect(overrideCalls[0].url).toBe("https://thaillm.example.test/v1/chat/completions");
  });

  it("OpenCode Zen uses the Zen chat completions endpoint", async () => {
    const { calls } = stubFetch({ choices: [{ message: { content: "zen" } }] });
    const provider = createOpenCodeZenProvider(SECRET, "opencode-model");
    expect(await provider.complete(completeReq)).toBe("zen");
    expect(requestShape(calls[0])).toMatchSnapshot();
    expect(calls[0].headers.authorization).toBe(`Bearer ${SECRET}`);
  });

  it("OpenAI uses chat completions and Responses web_search for research", async () => {
    const provider = createOpenAiProvider(SECRET, "gpt-test");
    const chat = stubFetch({ choices: [{ message: { content: "hello" } }] });
    expect(await provider.complete(completeReq)).toBe("hello");
    expect(requestShape(chat.calls[0])).toMatchSnapshot();
    expect(chat.calls[0].headers.authorization).toBe(`Bearer ${SECRET}`);

    const search = stubFetch({
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: "Grounding answer",
              annotations: [
                { type: "url_citation", url: "https://news.example.test/a", title: "News A" },
                { type: "url_citation", url: "https://news.example.test/b", title: "News B" },
              ],
            },
          ],
        },
      ],
    });
    const result = await provider.research!({ query: "metformin market news", maxSources: 2 });
    expect(result.text).toBe("Grounding answer");
    expect(result.sources).toEqual([
      { url: "https://news.example.test/a", title: "News A" },
      { url: "https://news.example.test/b", title: "News B" },
    ]);
    expect(requestShape(search.calls[0])).toMatchSnapshot();
  });

  it("Anthropic uses Messages, x-api-key, anthropic-version and web_search tool", async () => {
    const provider = createAnthropicProvider(SECRET, "claude-test");
    const chat = stubFetch({ content: [{ type: "text", text: "bonjour" }] });
    expect(await provider.complete(completeReq)).toBe("bonjour");
    expect(requestShape(chat.calls[0])).toMatchSnapshot();
    expect(chat.calls[0].headers["x-api-key"]).toBe(SECRET);
    expect(chat.calls[0].headers["anthropic-version"]).toBe("2023-06-01");

    const search = stubFetch({
      content: [
        {
          type: "web_search_tool_result",
          content: [{ type: "web_search_result", url: "https://news.example.test/a", title: "News A" }],
        },
        {
          type: "text",
          text: "Grounded text",
          citations: [{ type: "web_search_result_location", url: "https://news.example.test/b", title: "News B" }],
        },
      ],
    });
    const result = await provider.research!({ query: "metformin patent news", maxSources: 3 });
    expect(result).toEqual({
      text: "Grounded text",
      sources: [
        { url: "https://news.example.test/a", title: "News A" },
        { url: "https://news.example.test/b", title: "News B" },
      ],
    });
    expect(requestShape(search.calls[0])).toMatchSnapshot();
  });

  it("Gemini uses generateContent with x-goog-api-key and google_search grounding", async () => {
    const provider = createGeminiProvider(SECRET, "gemini-test");
    const chat = stubFetch({ candidates: [{ content: { parts: [{ text: "สวัสดี" }] } }] });
    expect(await provider.complete(completeReq)).toBe("สวัสดี");
    expect(requestShape(chat.calls[0])).toMatchSnapshot();
    expect(chat.calls[0].headers["x-goog-api-key"]).toBe(SECRET);
    expect(chat.calls[0].url).not.toContain(SECRET);

    const search = stubFetch({
      candidates: [
        {
          content: { parts: [{ text: "Grounded Gemini answer" }] },
          groundingMetadata: {
            groundingChunks: [
              { web: { uri: "https://news.example.test/g1", title: "G1" } },
              { web: { uri: "https://news.example.test/g2", title: "G2" } },
            ],
          },
        },
      ],
    });
    const result = await provider.research!({ query: "metformin Thai market", maxSources: 2 });
    expect(result).toEqual({
      text: "Grounded Gemini answer",
      sources: [
        { url: "https://news.example.test/g1", title: "G1" },
        { url: "https://news.example.test/g2", title: "G2" },
      ],
    });
    expect(requestShape(search.calls[0])).toMatchSnapshot();
  });

  it("xAI uses chat completions and Responses web_search for research", async () => {
    const provider = createXaiProvider(SECRET, "grok-test");
    const chat = stubFetch({ choices: [{ message: { content: "grok" } }] });
    expect(await provider.complete(completeReq)).toBe("grok");
    expect(requestShape(chat.calls[0])).toMatchSnapshot();
    expect(chat.calls[0].headers.authorization).toBe(`Bearer ${SECRET}`);

    const search = stubFetch({
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: "xAI grounded answer",
              annotations: [{ type: "url_citation", url: "https://news.example.test/x1", title: "X1" }],
            },
          ],
        },
      ],
    });
    const result = await provider.research!({ query: "metformin pricing news", maxSources: 1 });
    expect(result.text).toBe("xAI grounded answer");
    expect(result.sources).toEqual([{ url: "https://news.example.test/x1", title: "X1" }]);
    expect(requestShape(search.calls[0])).toMatchSnapshot();
  });

  it("OpenRouter bounds research to a single Exa search and reports billed usage", async () => {
    const provider = createOpenRouterProvider(SECRET, METERED_MODEL);
    const charge = vi.fn();
    const chat = stubFetch({ choices: [{ message: { content: "router" } }] });
    expect(await provider.complete({ ...completeReq, onCost: charge })).toBe("router");
    expect(charge).not.toHaveBeenCalled();
    expect(requestShape(chat.calls[0])).toMatchSnapshot();
    expect(chat.calls[0].headers.authorization).toBe(`Bearer ${SECRET}`);

    const search = stubFetch({
      usage: { cost: 0.012 },
      choices: [
        {
          message: {
            content: "OpenRouter grounded answer",
            annotations: [
              {
                type: "url_citation",
                url_citation: { url: "https://news.example.test/o1", title: "O1" },
              },
            ],
          },
        },
      ],
    });
    const result = await provider.research!({ query: "metformin generic launch", maxSources: 1, onCost: charge });
    expect(result.text).toBe("OpenRouter grounded answer");
    expect(charge).toHaveBeenCalledExactlyOnceWith(0.012);
    expect(result.sources).toEqual([{ url: "https://news.example.test/o1", title: "O1" }]);
    expect(requestShape(search.calls[0])).toMatchSnapshot();
  });
});

describe("LLM provider errors never leak keys", () => {
  const keyEnv: Record<ProviderId, keyof WorkerEnv> = {
    typhoon: "TYPHOON_API_KEY",
    thaillm: "THAILLM_API_KEY",
    gemini: "GEMINI_API_KEY",
    openai: "OPENAI_API_KEY",
    anthropic: "ANTHROPIC_API_KEY",
    xai: "XAI_API_KEY",
    openrouter: "OPENROUTER_API_KEY",
    opencode: "OPENCODE_API_KEY",
  };

  it("maps 401/429/500 without echoing the upstream body or key", async () => {
    for (const status of [401, 429, 500]) {
      for (const id of PROVIDER_IDS) {
        // Echo the key in the upstream error body to prove it is discarded.
        stubFetch({ error: { message: `bad key ${SECRET}` } }, status);
        const provider = createProvider(id, "test-model", { [keyEnv[id]]: SECRET } as WorkerEnv);
        let caught: unknown;
        try {
          await provider.complete({ system: "s", messages: [{ role: "user", content: "u" }] });
        } catch (error) {
          caught = error;
        }
        const error = readError(caught);
        const code = status === 401 ? "LLM_AUTH_FAILED" : status === 429 ? "LLM_RATE_LIMITED" : "LLM_UPSTREAM_ERROR";
        expect(error.code).toBe(code);
        expect(error.provider).toBe(id);
        expect(error.message).not.toContain(SECRET);
        expect(JSON.stringify(error)).not.toContain(SECRET);
        expect(String(error.stack ?? "")).not.toContain(SECRET);
      }
    }
  });

  it("reports missing keys and unknown providers safely", () => {
    for (const id of PROVIDER_IDS) {
      let caught: unknown;
      try {
        createProvider(id, "m", {});
      } catch (error) {
        caught = error;
      }
      expect(readError(caught).code).toBe("LLM_NOT_CONFIGURED");
    }
    let unknown: unknown;
    try {
      configuredProvider("writer", { REPORT_WRITER_PROVIDER: "not-a-provider", REPORT_WRITER_MODEL: "m" });
    } catch (error) {
      unknown = error;
    }
    expect(readError(unknown).code).toBe("LLM_UNKNOWN_PROVIDER");
  });

  it("declares research support only for providers with a documented web-search mechanism", () => {
    expect(RESEARCH_CAPABLE).toEqual({
      typhoon: false,
      thaillm: false,
      gemini: true,
      openai: true,
      anthropic: true,
      xai: true,
      openrouter: true,
      opencode: false,
    });
    for (const id of PROVIDER_IDS) {
      const provider: LlmProvider = createProvider(id, "m", { [keyEnv[id]]: "k" } as WorkerEnv);
      expect(provider.supportsResearch).toBe(RESEARCH_CAPABLE[id]);
      expect(typeof provider.research === "function").toBe(RESEARCH_CAPABLE[id]);
    }
  });
});

describe("configuredProvider env selection", () => {
  it("reads REPORT_RESEARCH_* and REPORT_WRITER_* and rejects non-research providers for research", () => {
    const env: WorkerEnv = {
      REPORT_RESEARCH_PROVIDER: "Gemini",
      REPORT_RESEARCH_MODEL: "gemini-test",
      GEMINI_API_KEY: SECRET,
      REPORT_WRITER_PROVIDER: "typhoon",
      REPORT_WRITER_MODEL: "typhoon-v2.5-30b-a3b-instruct",
      TYPHOON_API_KEY: SECRET,
    };
    const research = configuredProvider("research", env);
    expect(research.providerId).toBe("gemini");
    expect(research.model).toBe("gemini-test");
    expect(research.keyEnv).toBe("GEMINI_API_KEY");
    const writer = configuredProvider("writer", env);
    expect(writer.providerId).toBe("typhoon");
    expect(writer.model).toBe("typhoon-v2.5-30b-a3b-instruct");
    expect(writer.keyEnv).toBe("TYPHOON_API_KEY");
    // Configured provider summary contains no key.
    expect(JSON.stringify({ provider: research.providerId, model: research.model })).not.toContain(SECRET);

    expect(() => configuredProvider("research", { ...env, REPORT_RESEARCH_PROVIDER: "typhoon", TYPHOON_API_KEY: SECRET })).toThrow(LlmError);
  });
});
