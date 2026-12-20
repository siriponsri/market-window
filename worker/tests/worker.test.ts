import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRequest, resetWorkerStateForTests, type WorkerEnv } from "../src/index";
import {
  OPS_TOKEN_URL,
  parsePublication,
  resetEpoStateForTests,
  responseCacheKey,
} from "../src/epo";

function fixture(name: string): string {
  return readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
}

const XML = {
  family: fixture("family-ep2821418.xml"),
  familyUsOnly: fixture("family-us-only.xml"),
  fulltextAvailable: fixture("fulltext-available.xml"),
  fulltextAvailableEpA: fixture("fulltext-available-ep-a.xml"),
  fulltextUnavailable: fixture("fulltext-unavailable.xml"),
  claimsEpB1: fixture("claims-ep2821418b1.xml"),
  claimsEpA1: fixture("claims-ep2821418a1.xml"),
  claimsWo: fixture("claims-wo2013142218a1.xml"),
  descriptionEpB1: fixture("description-ep2821418b1.xml"),
  errorThrottling: fixture("ops-error-throttling.xml"),
  errorNotFound: fixture("ops-error-not-found.xml"),
};

const ENV: WorkerEnv = {
  EPO_OPS_KEY: "test-consumer-key",
  EPO_OPS_SECRET: "test-consumer-secret",
  ALLOWED_ORIGINS: "https://app.example.test,http://localhost:5173",
};

const TOKEN_JSON = JSON.stringify({ access_token: "tok-1", expires_in: "1200", token_type: "bearer" });

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

interface MockRoute {
  match: (url: string, call: Call) => boolean;
  body: string | ((call: Call) => string);
  status?: number | ((call: Call) => number);
  headers?: Record<string, string> | ((call: Call) => Record<string, string>);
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

function tokenRoute(accessToken = "tok-1", status = 200): MockRoute {
  return {
    match: (url, call) => url === OPS_TOKEN_URL && call.method === "POST",
    body: JSON.stringify({ access_token: accessToken, expires_in: "1200", token_type: "bearer" }),
    status,
    contentType: "application/json",
  };
}

function mockOps(routes: MockRoute[]) {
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
    const route = routes.find((candidate) => candidate.match(url, call));
    if (!route) return new Response("no mock route", { status: 500 });
    const status = typeof route.status === "function" ? route.status(call) : route.status ?? 200;
    const body = typeof route.body === "function" ? route.body(call) : route.body;
    const headersInit = typeof route.headers === "function" ? route.headers(call) : route.headers ?? {};
    return new Response(body, {
      status,
      headers: { "content-type": route.contentType ?? "application/xml", ...headersInit },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

function api(path: string, init: RequestInit = {}, env: WorkerEnv = ENV): Promise<Response> {
  return handleRequest(new Request(`https://api.example.test${path}`, init), env);
}

function urlEnds(suffix: string): (url: string) => boolean {
  return (url) => url.endsWith(suffix);
}

function familyAvailableRoutes(familyXml = XML.family): MockRoute[] {
  return [
    tokenRoute(),
    { match: (url) => url.startsWith("https://ops.epo.org/3.2/rest-services/family/"), body: familyXml },
  ];
}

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

describe("publication validation", () => {
  it("normalises spaces, dots and commas and accepts a missing kind", () => {
    expect(parsePublication(" ep 2821418 b1 ")).toMatchObject({ normalized: "EP2821418B1", candidates: ["EP2821418B1"] });
    expect(parsePublication("EP 2,821,418.B1")).toMatchObject({ normalized: "EP2821418B1" });
    expect(parsePublication("US 8,617,595")).toMatchObject({
      normalized: "US8617595",
      kind: null,
      candidates: ["US8617595B2", "US8617595B1"],
    });
  });

  it("rejects anything that is not a publication number", () => {
    for (const bad of ["", "EP", "EP123", "1234567", "EP1234567B1/../x", "EP1234567B123", "US8617595;drop", "EP1234567890123A"]) {
      expect(parsePublication(bad)).toBeNull();
    }
  });
});

describe("GET /api/health", () => {
  it("returns {ok:true} without calling EPO or requiring credentials", async () => {
    const { fetchMock } = mockOps([]);
    const response = await api("/api/health", { headers: { origin: "https://app.example.test" } }, ENV);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get("access-control-allow-origin")).toBe("https://app.example.test");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("EPO token handling", () => {
  it("fetches a token with Basic auth and client_credentials, then reuses it and never returns it", async () => {
    const { calls } = mockOps(familyAvailableRoutes());
    const first = await api("/api/epo/family/EP1000000B1");
    const second = await api("/api/epo/family/EP2000000B1");
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const tokenCalls = calls.filter((call) => call.url === OPS_TOKEN_URL);
    expect(tokenCalls).toHaveLength(1);
    expect(tokenCalls[0].method).toBe("POST");
    expect(tokenCalls[0].headers.authorization).toBe(
      `Basic ${Buffer.from("test-consumer-key:test-consumer-secret").toString("base64")}`,
    );
    expect(tokenCalls[0].body).toBe("grant_type=client_credentials");
    expect(tokenCalls[0].headers["content-type"]).toBe("application/x-www-form-urlencoded");

    const dataCalls = calls.filter((call) => call.url.includes("/rest-services/"));
    expect(dataCalls).toHaveLength(2);
    expect(dataCalls.every((call) => call.headers.authorization === "Bearer tok-1")).toBe(true);

    const firstBody = await first.text();
    expect(firstBody).not.toContain("tok-1");
    expect(firstBody).not.toContain("test-consumer-secret");
    expect(fakeCache.store.size).toBeGreaterThanOrEqual(2);
  });

  it("refreshes the token once on a 401 and retries the request", async () => {
    let tokenCount = 0;
    const routes: MockRoute[] = [
      {
        match: (url, call) => url === OPS_TOKEN_URL && call.method === "POST",
        body: () => {
          tokenCount += 1;
          return JSON.stringify({ access_token: `tok-${tokenCount}`, expires_in: "1200" });
        },
        contentType: "application/json",
      },
      {
        match: (url) => url.includes("/family/publication/docdb/EP.1000000.B1"),
        body: XML.family,
        status: (call) => (call.headers.authorization === "Bearer tok-1" ? 401 : 200),
      },
    ];
    const { calls } = mockOps(routes);
    const response = await api("/api/epo/family/EP1000000B1");
    expect(response.status).toBe(200);
    const body = (await response.json()) as { error?: string; data: { members: unknown[] } };
    expect(body.error).toBeUndefined();
    expect(body.data.members).toHaveLength(4);

    expect(calls.filter((call) => call.url === OPS_TOKEN_URL)).toHaveLength(2);
    const dataAuth = calls.filter((call) => call.url.includes("/rest-services/")).map((call) => call.headers.authorization);
    expect(dataAuth).toEqual(["Bearer tok-1", "Bearer tok-2"]);
  });

  it("returns 503 EPO_NOT_CONFIGURED when worker secrets are absent", async () => {
    const { fetchMock } = mockOps([]);
    const response = await api("/api/epo/family/EP2821418B1", {}, { ALLOWED_ORIGINS: ENV.ALLOWED_ORIGINS });
    expect(response.status).toBe(503);
    const body = (await response.json()) as { error?: string; errorCode?: string };
    expect(body.errorCode).toBe("EPO_NOT_CONFIGURED");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("GET /api/epo/family/:pub", () => {
  it("parses family members with country, number, kind, publication date and title", async () => {
    const { calls } = mockOps(familyAvailableRoutes());
    const response = await api("/api/epo/family/EP%202821418%20B1");
    expect(response.status).toBe(200);
    const envelope = (await response.json()) as {
      data: { requested: string; members: Array<Record<string, unknown>> };
      source: string;
      url: string;
      fetchedAt: string;
    };
    expect(envelope.source).toContain("EPO");
    expect(envelope.url).toBe("https://ops.epo.org/3.2/rest-services/family/publication/docdb/EP.2821418.B1");
    expect(typeof envelope.fetchedAt).toBe("string");
    expect(envelope.data.requested).toBe("EP2821418B1");
    expect(envelope.data.members).toEqual([
      { country: "US", number: "8617595", kind: "B2", publicationDate: "2013-12-31", title: null },
      {
        country: "EP",
        number: "2821418",
        kind: "A1",
        publicationDate: "2015-01-14",
        title: "Substituted pyrazolo compounds as kinase inhibitors",
      },
      {
        country: "EP",
        number: "2821418",
        kind: "B1",
        publicationDate: "2018-05-09",
        title: "Substituted pyrazolo compounds as kinase inhibitors",
      },
      { country: "WO", number: "2013142218", kind: "A1", publicationDate: "2013-09-26", title: null },
    ]);
    expect(calls[1].url).toBe("https://ops.epo.org/3.2/rest-services/family/publication/docdb/EP.2821418.B1");
    expect(calls[1].headers.accept).toBe("application/xml");
  });

  it("reuses the 24h Cache API response with the original fetchedAt", async () => {
    const { calls } = mockOps(familyAvailableRoutes());
    const first = (await (await api("/api/epo/family/EP2821418B1")).json()) as Record<string, unknown>;
    const callsAfterFirst = calls.length;
    const secondResponse = await api("/api/epo/family/EP2821418B1");
    const second = (await secondResponse.json()) as Record<string, unknown>;
    expect(secondResponse.status).toBe(200);
    expect(calls.length).toBe(callsAfterFirst);
    expect(second.fetchedAt).toBe(first.fetchedAt);
    expect(second.cached).toBe(true);
    expect(fakeCache.store.has(responseCacheKey("family", "EP2821418B1"))).toBe(true);
  });
});

describe("GET /api/epo/claims/:pub and /description/:pub", () => {
  const claimsRoutes: MockRoute[] = [
    tokenRoute(),
    { match: urlEnds("/EP.2821418.B1/fulltext"), body: XML.fulltextAvailable },
    { match: urlEnds("/EP.2821418.B1/claims"), body: XML.claimsEpB1 },
  ];

  it("returns claims for the requested document with claim numbers preserved", async () => {
    const { calls } = mockOps(claimsRoutes);
    const response = await api("/api/epo/claims/EP2821418B1");
    expect(response.status).toBe(200);
    const envelope = (await response.json()) as {
      data: {
        requested: string;
        used: string;
        usedReason: string;
        kind: string;
        paragraphs: string[];
        text: string;
        claimCount: number;
      };
    };
    expect(envelope.data.requested).toBe("EP2821418B1");
    expect(envelope.data.used).toBe("EP2821418B1");
    expect(envelope.data.usedReason).toContain("requested publication");
    expect(envelope.data.kind).toBe("claims");
    expect(envelope.data.claimCount).toBe(3);
    expect(envelope.data.paragraphs).toHaveLength(3);
    expect(envelope.data.paragraphs[0]).toBe(
      "1. A compound of formula (I) or a pharmaceutically acceptable salt thereof. wherein R1 is hydrogen or methyl and R2 is a substituted phenyl group.",
    );
    expect(envelope.data.paragraphs[1]).toBe(
      "2. A pharmaceutical composition comprising the compound of claim 1 and a carrier.",
    );
    expect(envelope.data.paragraphs[2]).toMatch(/^3\. A method of treating/);
    expect(envelope.data.text).toBe(envelope.data.paragraphs.join("\n\n"));
    expect(calls.some((call) => call.url.includes("/family/"))).toBe(false);
  });

  it("falls back from US8617595 (no kind) to the EP B family member before EP A and WO", async () => {
    const routes: MockRoute[] = [
      tokenRoute(),
      { match: urlEnds("/US.8617595.B2/fulltext"), status: 404, body: XML.errorNotFound },
      { match: urlEnds("/US.8617595.B1/fulltext"), status: 404, body: XML.errorNotFound },
      { match: urlEnds("/family/publication/docdb/US.8617595.B2"), body: XML.family },
      { match: urlEnds("/EP.2821418.B1/fulltext"), body: XML.fulltextAvailable },
      { match: urlEnds("/EP.2821418.B1/claims"), body: XML.claimsEpB1 },
    ];
    const { calls } = mockOps(routes);
    const response = await api("/api/epo/claims/US%208,617,595");
    expect(response.status).toBe(200);
    const envelope = (await response.json()) as {
      data: { requested: string; used: string; usedReason: string; paragraphs: string[] };
      urls: string[];
    };
    expect(envelope.data.requested).toBe("US8617595");
    expect(envelope.data.used).toBe("EP2821418B1");
    expect(envelope.data.usedReason).toContain("US8617595");
    expect(envelope.data.usedReason).toContain("EP B");
    expect(envelope.data.usedReason).toContain("EP2821418B1");
    expect(envelope.data.paragraphs[0]).toMatch(/^1\. A compound of formula/);
    expect(calls.some((call) => call.url.includes("/EP.2821418.A1/"))).toBe(false);
    expect(calls.some((call) => call.url.includes("/WO.2013142218"))).toBe(false);
  });

  it("uses EP A when EP B lacks full text and prefers it to WO", async () => {
    const routes: MockRoute[] = [
      tokenRoute(),
      { match: urlEnds("/US.8617595.B2/fulltext"), status: 404, body: XML.errorNotFound },
      { match: urlEnds("/US.8617595.B1/fulltext"), status: 404, body: XML.errorNotFound },
      { match: urlEnds("/family/publication/docdb/US.8617595.B2"), body: XML.family },
      { match: urlEnds("/EP.2821418.B1/fulltext"), status: 404, body: XML.errorNotFound },
      { match: urlEnds("/EP.2821418.A1/fulltext"), body: XML.fulltextAvailableEpA },
      { match: urlEnds("/EP.2821418.A1/claims"), body: XML.claimsEpA1 },
    ];
    const { calls } = mockOps(routes);
    const response = await api("/api/epo/claims/US8617595");
    expect(response.status).toBe(200);
    const envelope = (await response.json()) as { data: { used: string; usedReason: string; paragraphs: string[] } };
    expect(envelope.data.used).toBe("EP2821418A1");
    expect(envelope.data.usedReason).toContain("EP A");
    expect(envelope.data.paragraphs[0]).toBe("1. An application claim for a substituted pyrazolo compound.");
    expect(calls.some((call) => call.url.includes("/WO.2013142218"))).toBe(false);
  });

  it("uses WO when no EP family member has full text", async () => {
    const routes: MockRoute[] = [
      tokenRoute(),
      { match: urlEnds("/US.8617595.B2/fulltext"), status: 404, body: XML.errorNotFound },
      { match: urlEnds("/US.8617595.B1/fulltext"), status: 404, body: XML.errorNotFound },
      { match: urlEnds("/family/publication/docdb/US.8617595.B2"), body: XML.family },
      { match: urlEnds("/EP.2821418.B1/fulltext"), body: XML.fulltextUnavailable },
      { match: urlEnds("/EP.2821418.A1/fulltext"), body: XML.fulltextUnavailable },
      { match: urlEnds("/WO.2013142218.A1/fulltext"), body: XML.fulltextAvailable },
      { match: urlEnds("/WO.2013142218.A1/claims"), body: XML.claimsWo },
    ];
    mockOps(routes);
    const response = await api("/api/epo/claims/US8617595");
    expect(response.status).toBe(200);
    const envelope = (await response.json()) as { data: { used: string; usedReason: string } };
    expect(envelope.data.used).toBe("WO2013142218A1");
    expect(envelope.data.usedReason).toContain("WO");
  });

  it("returns a clear error envelope when no full text exists anywhere", async () => {
    const routes: MockRoute[] = [
      tokenRoute(),
      { match: urlEnds("/US.8617595.B2/fulltext"), status: 404, body: XML.errorNotFound },
      { match: urlEnds("/family/publication/docdb/US.8617595.B2"), body: XML.familyUsOnly },
    ];
    mockOps(routes);
    const response = await api("/api/epo/claims/US8617595B2");
    expect(response.status).toBe(404);
    const envelope = (await response.json()) as { data: null; error: string; errorCode: string; status: number };
    expect(envelope.data).toBeNull();
    expect(envelope.errorCode).toBe("EPO_NO_FULLTEXT");
    expect(envelope.status).toBe(404);
    expect(envelope.error).toMatch(/No claims full text is available/);
    expect(envelope.error).toContain("US8617595B2");
  });

  it("returns plain description paragraphs with entities decoded and whitespace collapsed", async () => {
    const routes: MockRoute[] = [
      tokenRoute(),
      { match: urlEnds("/EP.2821418.B1/fulltext"), body: XML.fulltextAvailable },
      { match: urlEnds("/EP.2821418.B1/description"), body: XML.descriptionEpB1 },
    ];
    mockOps(routes);
    const response = await api("/api/epo/description/EP2821418B1");
    expect(response.status).toBe(200);
    const envelope = (await response.json()) as { data: { paragraphs: string[]; kind: string } };
    expect(envelope.data.kind).toBe("description");
    expect(envelope.data.paragraphs).toEqual([
      "The present invention relates to substituted pyrazolo compounds and to A & B salts thereof.",
      "Paragraph two continues here with <groups> and a numeric entity α.",
      "[0003] A third paragraph describes the pharmaceutical composition.",
    ]);
  });
});

describe("throttling and errors", () => {
  it("surfaces an OPS throttling 403 as a 429 envelope with retryAfterSeconds and throttling headers", async () => {
    const routes: MockRoute[] = [
      tokenRoute(),
      {
        match: urlEnds("/EP.2821418.B1/fulltext"),
        status: 403,
        body: XML.errorThrottling,
        headers: {
          "retry-after": "120",
          "x-throttling-control": "Request rate limit reached; Status=red",
          "x-individualquotaperhour-used": "100",
        },
      },
    ];
    mockOps(routes);
    const response = await api("/api/epo/claims/EP2821418B1");
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("120");
    const envelope = (await response.json()) as {
      data: null;
      status: number;
      errorCode: string;
      retryAfterSeconds: number;
      epoThrottling: string;
      epoQuotaUsed: string;
      error: string;
    };
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(429);
    expect(envelope.errorCode).toBe("EPO_RATE_LIMITED");
    expect(envelope.retryAfterSeconds).toBe(120);
    expect(envelope.epoThrottling).toContain("Status=red");
    expect(envelope.epoQuotaUsed).toBe("100");
    expect(envelope.error).toMatch(/rate limit reached/);
    expect(envelope.error).toContain("exceeded the individual quota");
  });

  it("omits retryAfterSeconds when OPS gives no known wait", async () => {
    const routes: MockRoute[] = [
      tokenRoute(),
      { match: urlEnds("/EP.2821418.B1/fulltext"), status: 403, body: XML.errorThrottling },
    ];
    mockOps(routes);
    const response = await api("/api/epo/claims/EP2821418B1");
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBeNull();
    const envelope = (await response.json()) as { retryAfterSeconds?: number; errorCode: string };
    expect(envelope.errorCode).toBe("EPO_RATE_LIMITED");
    expect(envelope.retryAfterSeconds).toBeUndefined();
  });
});

describe("request validation and routing", () => {
  it("rejects an invalid publication number with 400 and makes no upstream call", async () => {
    const { fetchMock } = mockOps([]);
    for (const path of ["/api/epo/claims/not-a-patent", "/api/epo/family/EP123", "/api/epo/description/US8617595;x"]) {
      const response = await api(path);
      expect(response.status).toBe(400);
      const envelope = (await response.json()) as { data: null; error: string; errorCode: string; status: number };
      expect(envelope.data).toBeNull();
      expect(envelope.status).toBe(400);
      expect(envelope.errorCode).toBe("INVALID_PUBLICATION");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 for unknown routes and 405 for non-GET methods", async () => {
    const { fetchMock } = mockOps([]);
    const missing = await api("/api/unknown");
    expect(missing.status).toBe(404);
    const post = await api("/api/epo/family/EP2821418B1", { method: "POST" });
    expect(post.status).toBe(405);
    expect(post.headers.get("allow")).toBe("GET, OPTIONS");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("CORS allowlist", () => {
  it("answers allowed preflight with the exact origin and never '*'", async () => {
    mockOps([]);
    const response = await api("/api/epo/family/EP2821418B1", {
      method: "OPTIONS",
      headers: { origin: "https://app.example.test", "access-control-request-method": "GET" },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("https://app.example.test");
    expect(response.headers.get("access-control-allow-methods")).toContain("GET");
    expect(response.headers.get("vary")).toBe("Origin");
    expect(response.headers.get("access-control-allow-origin")).not.toBe("*");
  });

  it("denies a disallowed origin on preflight and GET without ACAO", async () => {
    const { fetchMock } = mockOps(familyAvailableRoutes());
    const preflight = await api("/api/epo/family/EP2821418B1", {
      method: "OPTIONS",
      headers: { origin: "https://evil.example.test", "access-control-request-method": "GET" },
    });
    expect(preflight.status).toBe(403);
    expect(preflight.headers.get("access-control-allow-origin")).toBeNull();

    const get = await api("/api/epo/family/EP2821418B1", { headers: { origin: "https://evil.example.test" } });
    expect(get.status).toBe(403);
    expect(get.headers.get("access-control-allow-origin")).toBeNull();
    const envelope = (await get.json()) as { errorCode: string };
    expect(envelope.errorCode).toBe("CORS_FORBIDDEN");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("allows GET without an Origin header (curl/health checks)", async () => {
    mockOps(familyAvailableRoutes());
    const response = await api("/api/epo/family/EP2821418B1");
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("defaults to the local dev origins when ALLOWED_ORIGINS is unset", async () => {
    mockOps([]);
    for (const origin of ["http://localhost:5173", "http://localhost:4173"]) {
      const response = await api(
        "/api/epo/family/EP2821418B1",
        { method: "OPTIONS", headers: { origin } },
        { EPO_OPS_KEY: "k", EPO_OPS_SECRET: "s" },
      );
      expect(response.status).toBe(204);
      expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    }
  });
});

describe("per-IP rate limit", () => {
  it("returns 429 with Retry-After after 60 requests per 10 minutes by default", async () => {
    mockOps(familyAvailableRoutes());
    const headers = { "x-forwarded-for": "203.0.113.9" };
    for (let i = 0; i < 60; i += 1) {
      const ok = await api("/api/epo/family/EP2821418B1", { headers });
      expect(ok.status).toBe(200);
    }
    const limited = await api("/api/epo/family/EP2821418B1", { headers });
    expect(limited.status).toBe(429);
    const retryHeader = Number(limited.headers.get("retry-after"));
    expect(retryHeader).toBeGreaterThan(0);
    expect(retryHeader).toBeLessThanOrEqual(600);
    const envelope = (await limited.json()) as { status: number; errorCode: string; retryAfterSeconds: number };
    expect(envelope.status).toBe(429);
    expect(envelope.errorCode).toBe("RATE_LIMITED");
    expect(envelope.retryAfterSeconds).toBe(retryHeader);
  });

  it("honours RATE_LIMIT_MAX / RATE_LIMIT_WINDOW_SECONDS overrides", async () => {
    mockOps(familyAvailableRoutes());
    const env: WorkerEnv = { ...ENV, RATE_LIMIT_MAX: "2", RATE_LIMIT_WINDOW_SECONDS: "30" };
    const headers = { "cf-connecting-ip": "198.51.100.7" };
    expect((await api("/api/epo/family/EP2821418B1", { headers }, env)).status).toBe(200);
    expect((await api("/api/epo/family/EP2821418B1", { headers }, env)).status).toBe(200);
    const limited = await api("/api/epo/family/EP2821418B1", { headers }, env);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeLessThanOrEqual(30);
  });
});
