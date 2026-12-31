import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRequest, resetWorkerStateForTests, type WorkerEnv } from "../src/index";
import { OPS_TOKEN_URL, resetEpoStateForTests } from "../src/epo";
import {
  LENS_INCLUDE_FIELDS,
  LENS_SEARCH_URL,
  LENS_SOURCE,
  extractLensDescription,
  lensPublicUrl,
  lensResponseCacheKey,
  parseLensRetryAfter,
} from "../src/lens";

const LENS_TOKEN = "lens-test-token-7f3c-never-leak";

function fixture(name: string): string {
  return readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
}

const LENS_US8617595 = fixture("lens-us8617595.json");
const XML_FULLTEXT_AVAILABLE = fixture("fulltext-available.xml");
const XML_CLAIMS_EP_B1 = fixture("claims-ep2821418b1.xml");

const ENV: WorkerEnv = {
  LENS_API_TOKEN: LENS_TOKEN,
  ALLOWED_ORIGINS: "https://app.example.test,http://localhost:5173",
};

const ENV_EPO: WorkerEnv = {
  EPO_OPS_KEY: "test-consumer-key",
  EPO_OPS_SECRET: "test-consumer-secret",
  ALLOWED_ORIGINS: "https://app.example.test",
};

const ENV_BOTH: WorkerEnv = {
  LENS_API_TOKEN: LENS_TOKEN,
  EPO_OPS_KEY: "test-consumer-key",
  EPO_OPS_SECRET: "test-consumer-secret",
  ALLOWED_ORIGINS: "https://app.example.test",
};

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

interface Reply {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
  contentType?: string;
}

class FakeCache {
  store = new Map<string, Response>();

  private key(request: RequestInfo | URL): string {
    if (typeof request === "string") return request;
    if (request instanceof URL) return request.toString();
    return request.url;
  }

  async match(request: RequestInfo | URL): Promise<Response | undefined> {
    const hit = this.store.get(this.key(request));
    return hit ? hit.clone() : undefined;
  }

  async put(request: RequestInfo | URL, response: Response): Promise<void> {
    this.store.set(this.key(request), response.clone());
  }

  async delete(request: RequestInfo | URL): Promise<boolean> {
    return this.store.delete(this.key(request));
  }
}

let fakeCache: FakeCache;

function mockFetch(handler: (call: Call) => Reply | Promise<Reply>) {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    const call: Call = {
      url,
      method: init?.method ?? "GET",
      headers,
      ...(typeof init?.body === "string" ? { body: init.body } : {}),
    };
    calls.push(call);
    const reply = await handler(call);
    return new Response(reply.body ?? "", {
      status: reply.status ?? 200,
      headers: { "content-type": reply.contentType ?? "application/json", ...(reply.headers ?? {}) },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

function api(path: string, init: RequestInit = {}, env: WorkerEnv = ENV): Promise<Response> {
  return handleRequest(new Request(`https://api.example.test${path}`, init), env);
}

function lensRecord(options: {
  jurisdiction?: string;
  docNumber?: string;
  kind: string;
  claims?: unknown;
  description?: string;
}): Record<string, unknown> {
  const jurisdiction = options.jurisdiction ?? "EP";
  const docNumber = options.docNumber ?? "2821418";
  const record: Record<string, unknown> = {
    lens_id: `100-000-000-000-${options.kind}`,
    jurisdiction,
    doc_number: docNumber,
    kind: options.kind,
    date_published: "2018-05-09",
    doc_key: `${jurisdiction}_${docNumber}_${options.kind}_20180509`,
    biblio: { invention_title: [{ text: "Substituted pyrazolo compounds", lang: "en" }] },
  };
  if (options.claims !== undefined) record.claims = options.claims;
  if (options.description !== undefined) record.description = { text: options.description, lang: "EN" };
  return record;
}

function lensPayload(records: Record<string, unknown>[]): string {
  return JSON.stringify({ total: records.length, max_score: 10, data: records });
}

const CLAIMS = {
  claims: [{ claim_text: ["1. A compound of formula (I) or a salt thereof."] }],
  lang: "EN",
};

beforeEach(() => {
  resetEpoStateForTests();
  resetWorkerStateForTests();
  fakeCache = new FakeCache();
  vi.stubGlobal("caches", { default: fakeCache });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resetEpoStateForTests();
  resetWorkerStateForTests();
});

describe("Lens.org patent lookup", () => {
  it("posts a jurisdiction/doc_number query with limited include fields and bearer auth", async () => {
    const { calls } = mockFetch(() => ({ body: LENS_US8617595 }));
    const response = await api("/api/patent/claims/US8617595");
    expect(response.status).toBe(200);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call.url).toBe(LENS_SEARCH_URL);
    expect(call.url).toBe("https://api.lens.org/patent/search");
    expect(call.method).toBe("POST");
    expect(call.headers.authorization).toBe(`Bearer ${LENS_TOKEN}`);
    expect(call.headers["content-type"]).toBe("application/json");
    expect(call.body).toBeDefined();
    const body = JSON.parse(call.body as string) as {
      query: { bool: { must: Array<{ term: Record<string, string> }> } };
      include: string[];
      size: number;
    };
    expect(body.query.bool.must).toEqual([
      { term: { jurisdiction: "US" } },
      { term: { doc_number: "8617595" } },
    ]);
    expect(body.include).toEqual([...LENS_INCLUDE_FIELDS]);
    expect(body.include).toContain("claims.claims.claim_text");
    expect(body.include).toContain("description.text");
    expect(body.include).toContain("biblio.invention_title");
    expect(body.include).toContain("families.simple_family.members");
    expect(body.size).toBe(25);
  });

  it("prefers the granted US B2 over the A1 and numbers claims from claim_text arrays", async () => {
    mockFetch(() => ({ body: LENS_US8617595 }));
    const response = await api("/api/patent/claims/US%208,617,595");
    expect(response.status).toBe(200);
    const raw = await response.text();
    expect(raw).not.toContain(LENS_TOKEN);
    const envelope = JSON.parse(raw) as {
      data: {
        requested: string;
        used: string;
        usedReason: string;
        kind: string;
        paragraphs: string[];
        text: string;
        claimCount: number;
      };
      source: string;
      url: string;
      fetchedAt: string;
    };
    expect(envelope.source).toBe(LENS_SOURCE);
    expect(envelope.source).toBe("Lens.org Patent API");
    expect(envelope.url).toBe(lensPublicUrl("US8617595B2"));
    expect(envelope.url).toBe("https://www.lens.org/lens/search/patent/list?q=US8617595B2");
    expect(typeof envelope.fetchedAt).toBe("string");
    expect(envelope.data.requested).toBe("US8617595");
    expect(envelope.data.used).toBe("US8617595B2");
    expect(envelope.data.usedReason).toContain("US8617595");
    expect(envelope.data.usedReason).toContain("multiple kinds");
    expect(envelope.data.usedReason).toContain("US8617595B2");
    expect(envelope.data.kind).toBe("claims");
    expect(envelope.data.claimCount).toBe(2);
    expect(envelope.data.paragraphs).toEqual([
      "1. A water filter cartridge comprising a cylindrical housing and a porous ceramic core. The cartridge of claim 1 wherein the porous ceramic core has a pore size between 0.5 and 5 micrometres.",
      "2. A method of filtering water using the cartridge of claim 1.",
    ]);
    expect(envelope.data.text).toBe(envelope.data.paragraphs.join("\n\n"));
  });

  it("prefers granted EP B1 over EP A1 when no kind is requested and honours an explicit kind", async () => {
    const payload = lensPayload([
      lensRecord({ kind: "A1", claims: CLAIMS, description: "Application description." }),
      lensRecord({ kind: "B1", claims: { claims: [{ claim_text: ["A granted claim."] }] }, description: "Granted description." }),
    ]);
    mockFetch(() => ({ body: payload }));

    const noKind = await api("/api/patent/claims/EP2821418");
    expect(noKind.status).toBe(200);
    const noKindEnvelope = (await noKind.json()) as {
      data: { requested: string; used: string; usedReason: string; paragraphs: string[] };
      url: string;
    };
    expect(noKindEnvelope.data.requested).toBe("EP2821418");
    expect(noKindEnvelope.data.used).toBe("EP2821418B1");
    expect(noKindEnvelope.data.usedReason).toContain("granted");
    expect(noKindEnvelope.data.paragraphs).toEqual(["1. A granted claim."]);
    expect(noKindEnvelope.url).toBe(lensPublicUrl("EP2821418B1"));

    const explicit = await api("/api/patent/claims/EP2821418A1");
    expect(explicit.status).toBe(200);
    const explicitEnvelope = (await explicit.json()) as { data: { used: string; paragraphs: string[] } };
    expect(explicitEnvelope.data.used).toBe("EP2821418A1");
    expect(explicitEnvelope.data.paragraphs).toEqual(["1. A compound of formula (I) or a salt thereof."]);
  });

  it("returns description paragraphs from description.text in the EPO data shape", async () => {
    mockFetch(() => ({ body: LENS_US8617595 }));
    const response = await api("/api/patent/description/US8617595");
    expect(response.status).toBe(200);
    const envelope = (await response.json()) as {
      data: { requested: string; used: string; kind: string; paragraphs: string[]; text: string; claimCount?: number };
      source: string;
    };
    expect(envelope.source).toBe(LENS_SOURCE);
    expect(envelope.data.requested).toBe("US8617595");
    expect(envelope.data.used).toBe("US8617595B2");
    expect(envelope.data.kind).toBe("description");
    expect(envelope.data.claimCount).toBeUndefined();
    expect(envelope.data.paragraphs).toEqual([
      "[0001] A water filter cartridge has a cylindrical housing holding a porous ceramic core.",
      "[0002] The porous ceramic core has a pore size between 0.5 and 5 micrometres.",
      "[0003] Packaging uses recycled cardboard and a printed leaflet.",
    ]);
    expect(envelope.data.text).toBe(envelope.data.paragraphs.join("\n\n"));
  });

  it("splits single-newline descriptions and collapses whitespace", () => {
    expect(
      extractLensDescription({
        description: { text: "First   paragraph.\nSecond\tparagraph.\n\nThird paragraph." },
      }),
    ).toEqual(["First paragraph. Second paragraph.", "Third paragraph."]);
  });

  it("returns a clear 404 envelope when no Lens record matches", async () => {
    mockFetch(() => ({ body: JSON.stringify({ total: 0, max_score: 0, data: [] }) }));
    const response = await api("/api/patent/claims/US9999999");
    expect(response.status).toBe(404);
    const envelope = (await response.json()) as {
      data: null;
      source: string;
      url: string;
      status: number;
      errorCode: string;
      error: string;
    };
    expect(envelope.data).toBeNull();
    expect(envelope.source).toBe(LENS_SOURCE);
    expect(envelope.url).toBe(lensPublicUrl("US9999999"));
    expect(envelope.status).toBe(404);
    expect(envelope.errorCode).toBe("LENS_NOT_FOUND");
    expect(envelope.error).toContain("US9999999");
  });
});

describe("Lens provider order on /api/patent/*", () => {
  it("uses Lens when LENS_API_TOKEN is set even if EPO secrets are also present", async () => {
    const { calls } = mockFetch(() => ({ body: LENS_US8617595 }));
    const response = await api("/api/patent/claims/US8617595", {}, ENV_BOTH);
    expect(response.status).toBe(200);
    const envelope = (await response.json()) as { source: string; data: { used: string } };
    expect(envelope.source).toBe(LENS_SOURCE);
    expect(envelope.data.used).toBe("US8617595B2");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(LENS_SEARCH_URL);
    expect(calls.some((call) => call.url.includes("ops.epo.org"))).toBe(false);
  });

  it("falls back to EPO OPS when LENS_API_TOKEN is absent or blank", async () => {
    for (const lensToken of [undefined, "", "   "]) {
      resetWorkerStateForTests();
      resetEpoStateForTests();
      fakeCache.store.clear();
      const { calls } = mockFetch((call) => {
        if (call.url === OPS_TOKEN_URL) {
          return { body: JSON.stringify({ access_token: "tok-1", expires_in: "1200" }) };
        }
        if (call.url.endsWith("/EP.2821418.B1/fulltext")) return { body: XML_FULLTEXT_AVAILABLE, contentType: "application/xml" };
        if (call.url.endsWith("/EP.2821418.B1/claims")) return { body: XML_CLAIMS_EP_B1, contentType: "application/xml" };
        return { status: 500, body: "unexpected" };
      });
      const env: WorkerEnv = { ...ENV_EPO, ...(lensToken !== undefined ? { LENS_API_TOKEN: lensToken } : {}) };
      const response = await api("/api/patent/claims/EP2821418B1", {}, env);
      expect(response.status).toBe(200);
      const envelope = (await response.json()) as { source: string; data: { paragraphs: string[]; used: string } };
      expect(envelope.source).toContain("EPO Open Patent Services");
      expect(envelope.data.used).toBe("EP2821418B1");
      expect(envelope.data.paragraphs[0]).toMatch(/^1\. A compound of formula/);
      expect(calls.some((call) => call.url === LENS_SEARCH_URL)).toBe(false);
      expect(calls.some((call) => call.url.includes("/rest-services/"))).toBe(true);
    }
  });

  it("returns 'patent text service not configured' when neither provider is configured", async () => {
    const { fetchMock } = mockFetch(() => ({ status: 500 }));
    for (const route of ["claims", "description"]) {
      const response = await api(`/api/patent/${route}/EP2821418B1`, {}, { ALLOWED_ORIGINS: "https://app.example.test" });
      expect(response.status).toBe(503);
      const envelope = (await response.json()) as {
        data: null;
        source: string;
        status: number;
        errorCode: string;
        error: string;
      };
      expect(envelope.data).toBeNull();
      expect(envelope.error).toBe("patent text service not configured");
      expect(envelope.errorCode).toBe("PATENT_TEXT_NOT_CONFIGURED");
      expect(envelope.status).toBe(503);
      expect(envelope.source).toBe("Market Window API");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps invalid publications at HTTP 400 and unknown patent routes at 404", async () => {
    const { fetchMock } = mockFetch(() => ({ status: 500 }));
    const bad = await api("/api/patent/claims/not-a-patent");
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { errorCode: string }).errorCode).toBe("INVALID_PUBLICATION");
    const family = await api("/api/patent/family/EP2821418B1");
    expect(family.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("Lens errors, rate limits and token safety", () => {
  it("maps 401 and 403 to a 502 auth envelope without forwarding the upstream body or token", async () => {
    for (const status of [401, 403]) {
      const upstreamBody = `upstream-body-${status} ${LENS_TOKEN} should-not-be-forwarded`;
      mockFetch(() => ({ status, body: upstreamBody }));
      const response = await api("/api/patent/claims/US8617595");
      expect(response.status).toBe(502);
      const raw = await response.text();
      expect(raw).not.toContain(LENS_TOKEN);
      expect(raw).not.toContain("should-not-be-forwarded");
      expect(raw).not.toContain("upstream-body");
      const envelope = JSON.parse(raw) as {
        data: null;
        source: string;
        status: number;
        errorCode: string;
        error: string;
      };
      expect(envelope.data).toBeNull();
      expect(envelope.source).toBe(LENS_SOURCE);
      expect(envelope.status).toBe(502);
      expect(envelope.errorCode).toBe("LENS_AUTH_FAILED");
      expect(envelope.error).toContain(`HTTP ${status}`);
      expect(fakeCache.store.size).toBe(0);
    }
  });

  it("maps 429 to a 429 envelope with Retry-After and retryAfterSeconds, dropping the body", async () => {
    mockFetch(() => ({
      status: 429,
      body: `upstream rate detail ${LENS_TOKEN}`,
      headers: { "retry-after": "45" },
    }));
    const response = await api("/api/patent/claims/US8617595");
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("45");
    const raw = await response.text();
    expect(raw).not.toContain(LENS_TOKEN);
    expect(raw).not.toContain("upstream rate detail");
    const envelope = JSON.parse(raw) as {
      data: null;
      status: number;
      errorCode: string;
      retryAfterSeconds: number;
      error: string;
    };
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(429);
    expect(envelope.errorCode).toBe("LENS_RATE_LIMITED");
    expect(envelope.retryAfterSeconds).toBe(45);
    expect(envelope.error).toContain("rate limit reached");
    expect(envelope.error).toContain("retry after 45s");
  });

  it("reads Lens rate-limit retry hint headers", () => {
    expect(parseLensRetryAfter(new Headers({ "x-rate-limit-retry-after-seconds": "12" }))).toBe(12);
    expect(parseLensRetryAfter(new Headers({ "x-rate-limit-retry-after-millis": "2500" }))).toBe(3);
    expect(
      parseLensRetryAfter(new Headers({ "x-rate-limit-reset-date": new Date(Date.now() + 5000).toUTCString() })),
    ).toBeGreaterThanOrEqual(4);
    expect(parseLensRetryAfter(new Headers())).toBeUndefined();
  });

  it("maps 5xx to a 502 upstream envelope without echoing the upstream body", async () => {
    mockFetch(() => ({ status: 503, body: "internal stack trace secret-trace" }));
    const response = await api("/api/patent/description/US8617595");
    expect(response.status).toBe(502);
    const raw = await response.text();
    expect(raw).not.toContain("internal stack trace");
    expect(raw).not.toContain("secret-trace");
    const envelope = JSON.parse(raw) as { data: null; errorCode: string; error: string; status: number };
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(502);
    expect(envelope.errorCode).toBe("LENS_UPSTREAM_ERROR");
    expect(envelope.error).toBe("Lens.org Patent API returned HTTP 503");
  });

  it("never puts the token in cache keys or exposes it in responses or logs", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { calls } = mockFetch(() => ({ body: LENS_US8617595 }));

    const response = await api("/api/patent/claims/US8617595");
    expect(response.status).toBe(200);
    const raw = await response.text();
    expect(raw).not.toContain(LENS_TOKEN);
    expect(calls[0].headers.authorization).toBe(`Bearer ${LENS_TOKEN}`);

    const keys = [...fakeCache.store.keys()];
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) expect(key).not.toContain(LENS_TOKEN);
    expect(fakeCache.store.has(lensResponseCacheKey("claims", "US8617595"))).toBe(true);

    const cachedResponse = await api("/api/patent/claims/US%208617595");
    expect(cachedResponse.status).toBe(200);
    const cachedEnvelope = (await cachedResponse.json()) as { cached?: boolean; source: string };
    expect(cachedEnvelope.cached).toBe(true);
    expect(cachedEnvelope.source).toBe(LENS_SOURCE);
    expect(calls).toHaveLength(1);
    expect(fakeCache.store.size).toBe(1);

    expect(logSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });
});
