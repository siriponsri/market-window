import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, configureFetcher, resetFetcher } from "../../src/lib/live/fetcher";
import { EPO_NOT_CONFIGURED, EPO_SOURCE, epoRequestUrl, getClaims, getDescription, getFamily } from "../../src/lib/live/epo";
import familyFixture from "./fixtures/epo/epo-family.json";
import claimsFixture from "./fixtures/epo/epo-claims.json";
import descriptionFixture from "./fixtures/epo/epo-description.json";
import rateLimitedFixture from "./fixtures/epo/epo-rate-limited.json";

const BASE = "https://market-window-live-api.example.workers.dev";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

describe("EPO OPS browser client", () => {
  beforeEach(() => {
    resetFetcher();
    clearCache();
    configureFetcher({ now: () => new Date("2026-12-20T10:00:00.000Z"), sleep: async () => {} });
  });

  afterEach(() => {
    resetFetcher();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns 'patent text service not configured' without fetching when VITE_MW_API_BASE is unset", async () => {
    vi.stubEnv("VITE_MW_API_BASE", "");
    const fetchMock = vi.fn();
    configureFetcher({ fetchImpl: fetchMock });

    const family = await getFamily("EP2821418B1");
    const claims = await getClaims("EP2821418B1");
    const description = await getDescription("US8617595");

    for (const envelope of [family, claims, description]) {
      expect(envelope.data).toBeNull();
      expect(envelope.error).toBe(EPO_NOT_CONFIGURED);
      expect(envelope.error).toBe("patent text service not configured");
      expect(envelope.source).toBe(EPO_SOURCE);
      expect(typeof envelope.fetchedAt).toBe("string");
    }
    expect(family.url).toBe("/api/epo/family/EP2821418B1");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("getFamily calls the Worker family route with the configured base and returns the envelope", async () => {
    vi.stubEnv("VITE_MW_API_BASE", `${BASE}/`);
    const calls: string[] = [];
    configureFetcher({
      fetchImpl: async (url) => {
        calls.push(url);
        return jsonResponse(familyFixture);
      },
    });

    const envelope = await getFamily("US 8,617,595");

    expect(calls).toEqual([`${BASE}/api/epo/family/US%208%2C617%2C595`]);
    expect(envelope.error).toBeUndefined();
    // The Worker envelope is unwrapped: upstream source, URL and original fetch time are kept.
    expect(envelope.source).toBe("EPO Open Patent Services (OPS v3.2)");
    expect(envelope.url).toBe("https://ops.epo.org/3.2/rest-services/family/publication/docdb/US.8617595.B2");
    expect(envelope.fetchedAt).toBe("2026-12-20T10:00:00.000Z");
    expect(envelope.data?.requested).toBe("US8617595");
    expect(envelope.data?.members).toHaveLength(3);
    expect(envelope.data?.members[1]).toMatchObject({
      country: "EP",
      number: "2821418",
      kind: "B1",
      publicationDate: "2018-05-09",
    });
  });

  it("getClaims calls the provider-neutral patent claims route and keeps the worker source", async () => {
    vi.stubEnv("VITE_MW_API_BASE", BASE);
    const calls: string[] = [];
    configureFetcher({
      fetchImpl: async (url) => {
        calls.push(url);
        return jsonResponse(claimsFixture);
      },
    });

    const envelope = await getClaims("US8617595");

    expect(calls).toEqual([`${BASE}/api/patent/claims/US8617595`]);
    expect(envelope.error).toBeUndefined();
    expect(envelope.source).toBe("EPO Open Patent Services (OPS v3.2)");
    expect(envelope.data?.requested).toBe("US8617595");
    expect(envelope.data?.used).toBe("EP2821418B1");
    expect(envelope.data?.usedReason).toContain("EP B");
    expect(envelope.data?.kind).toBe("claims");
    expect(envelope.data?.paragraphs).toHaveLength(2);
    expect(envelope.data?.text).toContain("1. A compound of formula (I)");
  });

  it("keeps the Lens.org provider name from the Worker envelope", async () => {
    vi.stubEnv("VITE_MW_API_BASE", BASE);
    configureFetcher({
      fetchImpl: async () =>
        jsonResponse({
          data: {
            requested: "US8617595",
            used: "US8617595B2",
            usedReason: "Lens.org Patent API returned multiple kinds for US8617595; using granted publication US8617595B2.",
            kind: "claims",
            paragraphs: ["1. A water filter cartridge comprising a cylindrical housing."],
            text: "1. A water filter cartridge comprising a cylindrical housing.",
            claimCount: 1,
          },
          source: "Lens.org Patent API",
          url: "https://www.lens.org/lens/search/patent/list?q=US8617595B2",
          fetchedAt: "2026-12-21T10:00:00.000Z",
        }),
    });

    const envelope = await getClaims("US8617595");

    expect(envelope.error).toBeUndefined();
    expect(envelope.source).toBe("Lens.org Patent API");
    expect(envelope.url).toBe("https://www.lens.org/lens/search/patent/list?q=US8617595B2");
    expect(envelope.data?.used).toBe("US8617595B2");
  });

  it("getDescription calls the provider-neutral patent description route", async () => {
    vi.stubEnv("VITE_MW_API_BASE", BASE);
    const calls: string[] = [];
    configureFetcher({
      fetchImpl: async (url) => {
        calls.push(url);
        return jsonResponse(descriptionFixture);
      },
    });

    const envelope = await getDescription("EP2821418B1");

    expect(calls).toEqual([`${BASE}/api/patent/description/EP2821418B1`]);
    expect(envelope.error).toBeUndefined();
    expect(envelope.data?.kind).toBe("description");
    expect(envelope.data?.used).toBe("EP2821418B1");
    expect(envelope.data?.paragraphs[0]).toContain("substituted pyrazolo compounds");
  });

  it("passes through a Worker rate-limit envelope without throwing", async () => {
    vi.stubEnv("VITE_MW_API_BASE", BASE);
    const calls: string[] = [];
    configureFetcher({
      fetchImpl: async (url) => {
        calls.push(url);
        return jsonResponse(rateLimitedFixture, 429, { "retry-after": "60" });
      },
    });

    const envelope = await getClaims("EP2821418B1");

    expect(calls).toEqual([`${BASE}/api/patent/claims/EP2821418B1`]);
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(429);
    expect(envelope.retryAfterSeconds).toBe(60);
    expect(envelope.error).toContain("rate limit reached");
  });

  it("passes through a 400 invalid-publication envelope", async () => {
    vi.stubEnv("VITE_MW_API_BASE", BASE);
    configureFetcher({
      fetchImpl: async () =>
        jsonResponse(
          {
            data: null,
            source: "Market Window API",
            url: `${BASE}/api/epo/family/bad`,
            fetchedAt: "2026-12-20T10:00:00.000Z",
            error: "Invalid publication number.",
            status: 400,
            errorCode: "INVALID_PUBLICATION",
          },
          400,
        ),
    });

    const envelope = await getFamily("bad");

    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(400);
    expect(envelope.error).toContain("Invalid publication number");
  });

  it("builds endpoint URLs with an optional base", () => {
    vi.stubEnv("VITE_MW_API_BASE", "");
    expect(epoRequestUrl("family", "EP2821418B1")).toBe("/api/epo/family/EP2821418B1");
    expect(epoRequestUrl("claims", "EP2821418B1")).toBe("/api/patent/claims/EP2821418B1");
    vi.stubEnv("VITE_MW_API_BASE", `${BASE}//`);
    expect(epoRequestUrl("description", "US 8617595")).toBe(`${BASE}/api/patent/description/US%208617595`);
  });
});
