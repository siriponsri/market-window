import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, configureFetcher, resetFetcher } from "../../src/lib/live/fetcher";
import { EGP_NOT_CONFIGURED, EGP_SOURCE, egpRequestUrl, getEgpContracts, type EgpData } from "../../src/lib/live/egp";

const BASE = "https://market-window-live-api.example.workers.dev";
const FETCHED_AT = "2026-12-21T05:00:00.000Z";

const project = {
  projectId: "68019000001",
  projectName: "จัดซื้อเมทฟอร์มิน 500 มก. ยาเม็ด",
  projectType: "จัดซื้อยา",
  buyer: "โรงพยาบาลตัวอย่าง",
  buyerSub: "กลุ่มงานเภสัชกรรม",
  method: "คัดเลือก",
  announceDate: "2024-08-20",
  transactionDate: "2025-05-28",
  budgetThb: 1500000,
  referencePriceThb: 1650000.5,
  agreedPriceThb: 1498000,
  status: "ลงนามสัญญาแล้ว",
  province: "กรุงเทพมหานคร",
  winners: [
    {
      name: "บริษัท ตัวอย่างยา จำกัด",
      contractNo: "สข.123/2568",
      contractDate: "2025-05-28",
      priceThb: 1498000,
      status: "ลงนามสัญญา",
    },
  ],
};

function workerEnvelope(overrides: Record<string, unknown> = {}) {
  const data: EgpData = {
    query: "metformin",
    years: [2568, 2569],
    projects: [project],
    byYear: [
      { year: 2568, total: 1, returned: 1, truncated: false },
      { year: 2569, total: 0, returned: 0, truncated: false },
    ],
    total: 1,
    returned: 1,
    truncated: false,
  };
  return {
    data,
    source: EGP_SOURCE,
    url: "https://govspending.data.go.th/",
    fetchedAt: FETCHED_AT,
    total: 1,
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

describe("Thai e-GP browser client", () => {
  beforeEach(() => {
    resetFetcher();
    clearCache();
    configureFetcher({ now: () => new Date(FETCHED_AT), sleep: async () => {} });
  });

  afterEach(() => {
    resetFetcher();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns 'e-GP service not configured' without fetching when VITE_MW_API_BASE is unset", async () => {
    vi.stubEnv("VITE_MW_API_BASE", "");
    const fetchMock = vi.fn();
    configureFetcher({ fetchImpl: fetchMock });

    const plain = await getEgpContracts("metformin");
    const withYears = await getEgpContracts("metformin", [2568, 2569]);

    for (const envelope of [plain, withYears]) {
      expect(envelope.data).toBeNull();
      expect(envelope.error).toBe(EGP_NOT_CONFIGURED);
      expect(envelope.error).toBe("e-GP service not configured");
      expect(envelope.source).toBe(EGP_SOURCE);
      expect(typeof envelope.fetchedAt).toBe("string");
    }
    expect(plain.url).toBe("/api/egp/contracts?q=metformin");
    expect(withYears.url).toBe("/api/egp/contracts?q=metformin&years=2568%2C2569");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("calls the Worker contracts route with the configured base and unwraps the envelope", async () => {
    vi.stubEnv("VITE_MW_API_BASE", `${BASE}/`);
    const calls: string[] = [];
    configureFetcher({
      fetchImpl: async (url) => {
        calls.push(url);
        return jsonResponse(workerEnvelope());
      },
    });

    const envelope = await getEgpContracts("metformin");

    expect(calls).toEqual([`${BASE}/api/egp/contracts?q=metformin`]);
    expect(envelope.error).toBeUndefined();
    expect(envelope.source).toBe(EGP_SOURCE);
    expect(envelope.url).toBe("https://govspending.data.go.th/");
    expect(envelope.fetchedAt).toBe(FETCHED_AT);
    expect(envelope.total).toBe(1);
    expect(envelope.truncated).toBeUndefined();
    expect(envelope.data?.query).toBe("metformin");
    expect(envelope.data?.years).toEqual([2568, 2569]);
    expect(envelope.data?.projects).toHaveLength(1);
    expect(envelope.data?.projects[0]).toMatchObject({
      projectId: "68019000001",
      transactionDate: "2025-05-28",
      budgetThb: 1500000,
      agreedPriceThb: 1498000,
    });
    expect(envelope.data?.projects[0].winners[0]).toMatchObject({
      name: "บริษัท ตัวอย่างยา จำกัด",
      contractNo: "สข.123/2568",
      priceThb: 1498000,
    });
    expect(envelope.data?.byYear).toEqual([
      { year: 2568, total: 1, returned: 1, truncated: false },
      { year: 2569, total: 0, returned: 0, truncated: false },
    ]);
  });

  it("passes requested years and keeps the Worker truncation fields", async () => {
    vi.stubEnv("VITE_MW_API_BASE", BASE);
    const calls: string[] = [];
    configureFetcher({
      fetchImpl: async (url) => {
        calls.push(url);
        return jsonResponse(
          workerEnvelope({
            total: 316,
            truncated: true,
            data: {
              ...workerEnvelope().data,
              years: [2569],
              byYear: [{ year: 2569, total: 316, returned: 1, truncated: true }],
              total: 316,
              returned: 1,
              truncated: true,
            },
          }),
        );
      },
    });

    const envelope = await getEgpContracts("metformin", [2569]);

    expect(calls).toEqual([`${BASE}/api/egp/contracts?q=metformin&years=2569`]);
    expect(envelope.truncated).toBe(true);
    expect(envelope.total).toBe(316);
    expect(envelope.data?.truncated).toBe(true);
    expect(envelope.data?.returned).toBe(1);
  });

  it("passes through a Worker 429 rate-limit envelope without throwing", async () => {
    vi.stubEnv("VITE_MW_API_BASE", BASE);
    const calls: string[] = [];
    configureFetcher({
      fetchImpl: async (url) => {
        calls.push(url);
        return jsonResponse(
          {
            data: null,
            source: EGP_SOURCE,
            url: "https://govspending.data.go.th/",
            fetchedAt: FETCHED_AT,
            error: "e-GP upstream rate limit reached (HTTP 429)",
            status: 429,
            errorCode: "EGP_RATE_LIMITED",
          },
          429,
          { "retry-after": "60" },
        );
      },
    });

    const envelope = await getEgpContracts("metformin");

    expect(calls).toEqual([`${BASE}/api/egp/contracts?q=metformin`]);
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(429);
    expect(envelope.retryAfterSeconds).toBe(60);
    expect(envelope.error).toContain("rate limit reached");
  });

  it("passes through a Worker 400 invalid-query envelope", async () => {
    vi.stubEnv("VITE_MW_API_BASE", BASE);
    configureFetcher({
      fetchImpl: async () =>
        jsonResponse(
          {
            data: null,
            source: EGP_SOURCE,
            url: "https://govspending.data.go.th/",
            fetchedAt: FETCHED_AT,
            error: "Invalid ingredient query. Use 2 to 60 letters, digits, spaces or hyphens.",
            status: 400,
            errorCode: "INVALID_QUERY",
          },
          400,
        ),
    });

    const envelope = await getEgpContracts("a");

    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(400);
    expect(envelope.error).toContain("Invalid ingredient query");
  });

  it("passes through a Worker 503 not-configured envelope", async () => {
    vi.stubEnv("VITE_MW_API_BASE", BASE);
    configureFetcher({
      fetchImpl: async () =>
        jsonResponse(
          {
            data: null,
            source: EGP_SOURCE,
            url: "https://govspending.data.go.th/",
            fetchedAt: FETCHED_AT,
            error: "e-GP service not configured",
            status: 503,
            errorCode: "EGP_NOT_CONFIGURED",
          },
          503,
        ),
    });

    const envelope = await getEgpContracts("metformin");

    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(503);
    expect(envelope.error).toContain("e-GP service not configured");
  });

  it("builds endpoint URLs with an optional base", () => {
    vi.stubEnv("VITE_MW_API_BASE", "");
    expect(egpRequestUrl("metformin")).toBe("/api/egp/contracts?q=metformin");
    vi.stubEnv("VITE_MW_API_BASE", `${BASE}//`);
    expect(egpRequestUrl("metformin", [2568, 2569])).toBe(
      `${BASE}/api/egp/contracts?q=metformin&years=2568%2C2569`,
    );
  });
});
