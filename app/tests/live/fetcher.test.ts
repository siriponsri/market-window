import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  cacheSize,
  clearCache,
  configureFetcher,
  fetchJson,
  localErrorEnvelope,
  MAX_RETRY_AFTER_MS,
  MAX_TOTAL_WAIT_MS,
  resetFetcher,
} from "../../src/lib/live/fetcher";
import { jsonResponse } from "./test-utils";

const FIXED_NOW = () => new Date("2026-12-20T10:00:00.000Z");

describe("live fetcher", () => {
  beforeEach(() => {
    resetFetcher();
    configureFetcher({ now: FIXED_NOW, sleep: async () => {}, timeoutMs: 1000 });
  });

  afterEach(() => {
    resetFetcher();
  });

  it("returns a success envelope with parsed JSON and an ISO fetchedAt", async () => {
    let calls = 0;
    configureFetcher({
      fetchImpl: async () => {
        calls += 1;
        return jsonResponse({ ok: true, value: 42 });
      },
    });
    const envelope = await fetchJson<{ ok: boolean; value: number }>("https://example.test/a", "Test source");
    expect(calls).toBe(1);
    expect(envelope).toEqual({
      data: { ok: true, value: 42 },
      source: "Test source",
      url: "https://example.test/a",
      fetchedAt: "2026-12-20T10:00:00.000Z",
      status: 200,
    });
    expect(envelope.error).toBeUndefined();
  });

  it("caches per session keyed by URL and dedupes concurrent callers", async () => {
    let calls = 0;
    configureFetcher({
      fetchImpl: async () => {
        calls += 1;
        await Promise.resolve();
        return jsonResponse({ n: calls });
      },
    });
    const [first, second] = await Promise.all([
      fetchJson<{ n: number }>("https://example.test/cache", "S"),
      fetchJson<{ n: number }>("https://example.test/cache", "S"),
    ]);
    expect(calls).toBe(1);
    expect(first.data).toEqual({ n: 1 });
    expect(second.data).toEqual({ n: 1 });
    expect(first.fetchedAt).toBe(second.fetchedAt);

    const third = await fetchJson<{ n: number }>("https://example.test/cache", "S");
    expect(calls).toBe(1);
    expect(third.data).toEqual({ n: 1 });
    expect(cacheSize()).toBe(1);

    await fetchJson<{ n: number }>("https://example.test/other", "S");
    expect(calls).toBe(2);
    expect(cacheSize()).toBe(2);
    clearCache();
    expect(cacheSize()).toBe(0);
  });

  it("keys the cache by source identity as well as URL", async () => {
    let calls = 0;
    configureFetcher({
      fetchImpl: async () => {
        calls += 1;
        return jsonResponse({ n: calls });
      },
    });
    const [first, second] = await Promise.all([
      fetchJson<{ n: number }>("https://example.test/shared", "Source A"),
      fetchJson<{ n: number }>("https://example.test/shared", "Source B"),
    ]);
    expect(calls).toBe(2);
    expect(first.source).toBe("Source A");
    expect(second.source).toBe("Source B");
    expect(cacheSize()).toBe(2);
    const again = await fetchJson<{ n: number }>("https://example.test/shared", "Source A");
    expect(again.source).toBe("Source A");
    expect(calls).toBe(2);
  });

  it("retries once on 500 after backoff and then succeeds", async () => {
    const sleeps: number[] = [];
    configureFetcher({
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      retryDelayMs: 25,
      fetchImpl: (() => {
        let calls = 0;
        return async () => {
          calls += 1;
          return calls === 1
            ? jsonResponse({ error: { message: "server exploded" } }, 500)
            : jsonResponse({ ok: 1 });
        };
      })(),
    });
    const envelope = await fetchJson<{ ok: number }>("https://example.test/retry500", "S");
    expect(envelope.data).toEqual({ ok: 1 });
    expect(envelope.error).toBeUndefined();
    expect(sleeps).toEqual([25]);
  });

  it("retries 429 honouring Retry-After seconds", async () => {
    const sleeps: number[] = [];
    configureFetcher({
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      retryDelayMs: 10,
      fetchImpl: (() => {
        let calls = 0;
        return async () => {
          calls += 1;
          return calls === 1
            ? jsonResponse({ error: "slow down" }, 429, { "retry-after": "2" })
            : jsonResponse({ ok: true });
        };
      })(),
    });
    const envelope = await fetchJson<{ ok: boolean }>("https://example.test/retry429", "S");
    expect(envelope.data).toEqual({ ok: true });
    expect(sleeps).toEqual([2000]);
  });

  it("returns 429 retryAfterSeconds instead of waiting longer than the UI cap", async () => {
    const sleeps: number[] = [];
    let calls = 0;
    configureFetcher({
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      fetchImpl: async () => {
        calls += 1;
        return jsonResponse({ error: { message: "rate limited" } }, 429, { "retry-after": "30" });
      },
    });
    const envelope = await fetchJson<{ ok: boolean }>("https://example.test/wait30", "S");
    expect(calls).toBe(1);
    expect(sleeps).toEqual([]);
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(429);
    expect(envelope.retryAfterSeconds).toBe(30);
    expect(envelope.error).toBe("HTTP 429: rate limited");
    expect(MAX_TOTAL_WAIT_MS).toBe(10_000);
  });

  it("caps a very long Retry-After at 60 s and surfaces the wait", async () => {
    const sleeps: number[] = [];
    configureFetcher({
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      fetchImpl: async () =>
        jsonResponse({ error: { message: "rate limited" } }, 429, { "retry-after": "3600" }),
    });
    const envelope = await fetchJson<unknown>("https://example.test/wait3600", "S");
    expect(sleeps).toEqual([]);
    expect(MAX_RETRY_AFTER_MS).toBe(60_000);
    expect(envelope.retryAfterSeconds).toBe(60);
  });

  it("caps total retry waiting at 10 s across attempts", async () => {
    const sleeps: number[] = [];
    let calls = 0;
    configureFetcher({
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      fetchImpl: async () => {
        calls += 1;
        return jsonResponse({ error: { message: "rate limited" } }, 429, { "retry-after": "6" });
      },
    });
    const envelope = await fetchJson<unknown>("https://example.test/total-wait", "S", { retries: 2 });
    expect(calls).toBe(2);
    expect(sleeps).toEqual([6000]);
    expect(envelope.data).toBeNull();
    expect(envelope.retryAfterSeconds).toBe(6);
    expect(envelope.status).toBe(429);
  });

  it("returns an error envelope when the retry also fails with 5xx", async () => {
    let calls = 0;
    configureFetcher({
      fetchImpl: async () => {
        calls += 1;
        return jsonResponse({ error: { message: "still down" } }, 503);
      },
    });
    const envelope = await fetchJson<unknown>("https://example.test/down", "S");
    expect(calls).toBe(2);
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(503);
    expect(envelope.error).toBe("HTTP 503: still down");
    // Failed envelopes are evicted so a later action can retry.
    expect(cacheSize()).toBe(0);
  });

  it("does not retry 404 and reports the status", async () => {
    let calls = 0;
    configureFetcher({
      fetchImpl: async () => {
        calls += 1;
        return jsonResponse({ error: { code: "NOT_FOUND", message: "No matches found!" } }, 404);
      },
    });
    const envelope = await fetchJson<unknown>("https://example.test/missing", "S");
    expect(calls).toBe(1);
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(404);
    expect(envelope.errorCode).toBe("NOT_FOUND");
    expect(envelope.error).toBe("HTTP 404: No matches found!");
  });

  it("retries a network error once and then returns an error value, never throws", async () => {
    let calls = 0;
    configureFetcher({
      fetchImpl: async () => {
        calls += 1;
        throw new TypeError("fetch failed");
      },
    });
    const envelope = await fetchJson<unknown>("https://example.test/network", "S");
    expect(calls).toBe(2);
    expect(envelope.data).toBeNull();
    expect(envelope.error).toBe("Network error: fetch failed");
    expect(envelope.status).toBeUndefined();
  });

  it("adds the retry parameter only after a network error and keeps the plain source URL", async () => {
    const urls: string[] = [];
    configureFetcher({
      fetchImpl: async (input) => {
        urls.push(input);
        if (urls.length === 1) throw new TypeError("Failed to fetch");
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    });
    const envelope = await fetchJson<{ ok: boolean }>("https://example.test/cors?id=1", "S", { retryParam: "_" });
    expect(urls[0]).toBe("https://example.test/cors?id=1");
    expect(urls[1]).toMatch(/^https:\/\/example\.test\/cors\?id=1&_=\d+-1$/);
    expect(envelope.data).toEqual({ ok: true });
    expect(envelope.url).toBe("https://example.test/cors?id=1");
  });

  it("times out a hanging request and reports the timeout", async () => {
    let calls = 0;
    configureFetcher({
      fetchImpl: (_input, init) => {
        calls += 1;
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        });
      },
    });
    const envelope = await fetchJson<unknown>("https://example.test/slow", "S", { timeoutMs: 20, retries: 0 });
    expect(calls).toBe(1);
    expect(envelope.data).toBeNull();
    expect(envelope.error).toBe("Request timed out after 20ms");
  });

  it("returns an error envelope for invalid JSON", async () => {
    configureFetcher({
      fetchImpl: async () => new Response("<html>not json</html>", { status: 200 }),
    });
    const envelope = await fetchJson<unknown>("https://example.test/html", "S");
    expect(envelope.data).toBeNull();
    expect(envelope.error).toMatch(/^Invalid JSON response:/);
  });

  it("builds local validation error envelopes without fetching", () => {
    const envelope = localErrorEnvelope("Source", "https://example.test/local", "Enter a drug name");
    expect(envelope.data).toBeNull();
    expect(envelope.error).toBe("Enter a drug name");
    expect(envelope.source).toBe("Source");
    expect(envelope.url).toBe("https://example.test/local");
    expect(envelope.fetchedAt).toBe("2026-12-20T10:00:00.000Z");
  });
});
