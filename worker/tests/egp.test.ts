import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EGP_PUBLIC_URL,
  EGP_SOURCE,
  EGP_UPSTREAM_URL,
  defaultEgpYears,
  egpResponseCacheKey,
  egpUpstreamUrl,
  handleEgpContractsRequest,
  normaliseEgpProject,
  parseEgpYears,
  parseThaiAmount,
  parseThaiDate,
  thaiFiscalYear,
  validateEgpQuery,
  type EgpData,
} from "../src/egp";
import { handleRequest, resetWorkerStateForTests, type WorkerEnv } from "../src/index";

const API_KEY = "test-opend-key-9f3c";

function fixture(name: string): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")) as Record<string, unknown>;
}

const FIXTURE_2568 = fixture("egp-2568.json");
const FIXTURE_2569 = fixture("egp-2569.json");

const ENV: WorkerEnv = {
  OPEND_API_KEY: API_KEY,
  ALLOWED_ORIGINS: "https://app.example.test,http://localhost:5173",
};

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
}

interface MockReply {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
  raw?: string;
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

function mockFetch(handler: (call: Call) => MockReply | Promise<MockReply>) {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    const call: Call = { url, method: init?.method ?? "GET", headers };
    calls.push(call);
    const reply = await handler(call);
    const body = reply.raw !== undefined ? reply.raw : JSON.stringify(reply.body ?? {});
    return new Response(body, {
      status: reply.status ?? 200,
      headers: { "content-type": "application/json", ...(reply.headers ?? {}) },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

function byYear(handler?: (year: string, call: Call) => MockReply): (call: Call) => MockReply {
  return (call) => {
    const year = new URL(call.url).searchParams.get("year") ?? "";
    if (handler) return handler(year, call);
    if (year === "2568") return { body: FIXTURE_2568 };
    if (year === "2569") return { body: FIXTURE_2569 };
    return { body: { success: true, total: 0, data: [] } };
  };
}

function api(path: string, init: RequestInit = {}, env: WorkerEnv = ENV): Promise<Response> {
  return handleRequest(new Request(`https://api.example.test${path}`, init), env);
}

function fixNow(iso = "2026-12-21T05:00:00.000Z") {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(iso));
}

beforeEach(() => {
  resetWorkerStateForTests();
  fakeCache = new FakeCache();
  vi.stubGlobal("caches", { default: fakeCache });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resetWorkerStateForTests();
});

describe("query validation", () => {
  it("accepts letters, digits, spaces, hyphens and Thai letters", () => {
    expect(validateEgpQuery("metformin")).toBe("metformin");
    expect(validateEgpQuery("  METFORMIN   500 mg ")).toBe("METFORMIN 500 mg");
    expect(validateEgpQuery("metformin-dapagliflozin")).toBe("metformin-dapagliflozin");
    expect(validateEgpQuery("ยาเม็ด metformin")).toBe("ยาเม็ด metformin");
    expect(validateEgpQuery("a".repeat(60))).toBe("a".repeat(60));
    expect(validateEgpQuery("ab")).toBe("ab");
  });

  it("rejects missing, short, long or non-whitelisted input", () => {
    for (const bad of [
      null,
      undefined,
      "",
      "   ",
      "a",
      "a".repeat(61),
      "metformin;drop",
      "<script>",
      "api-key=abc",
      "metformin/../x",
      "metformin+500",
      "metformin_500",
      "metformin\n500",
      "metformin?year=2568",
      "เมทฟอร์มิน,500",
    ]) {
      expect(validateEgpQuery(bad as string | null | undefined)).toBeNull();
    }
  });
});

describe("Thai fiscal years", () => {
  it("starts the Thai fiscal year on 1 October and adds 543 to the CE start year", () => {
    expect(thaiFiscalYear(new Date("2026-09-30T23:59:59Z"))).toBe(2568);
    expect(thaiFiscalYear(new Date("2026-10-01T00:00:00Z"))).toBe(2569);
    expect(thaiFiscalYear(new Date("2026-12-21T00:00:00Z"))).toBe(2569);
    expect(thaiFiscalYear(new Date("2027-01-15T00:00:00Z"))).toBe(2569);
    expect(thaiFiscalYear(new Date("2027-09-30T00:00:00Z"))).toBe(2569);
    expect(thaiFiscalYear(new Date("2027-10-01T00:00:00Z"))).toBe(2570);
  });

  it("defaults to the current and previous fiscal years, ascending", () => {
    expect(defaultEgpYears(new Date("2026-12-21T00:00:00Z"))).toEqual([2568, 2569]);
    expect(defaultEgpYears(new Date("2026-09-30T00:00:00Z"))).toEqual([2567, 2568]);
    const now = new Date("2026-12-21T00:00:00Z");
    expect(parseEgpYears(null, now)).toEqual([2568, 2569]);
    expect(parseEgpYears("", now)).toEqual([2568, 2569]);
    expect(parseEgpYears("  ", now)).toEqual([2568, 2569]);
  });

  it("parses comma lists, de-duplicates and sorts them", () => {
    expect(parseEgpYears("2569, 2568, 2569")).toEqual([2568, 2569]);
    expect(parseEgpYears("2568")).toEqual([2568]);
    expect(parseEgpYears("2568,2569,2570,2571,2572")).toEqual([2568, 2569, 2570, 2571, 2572]);
    for (const bad of [
      "abc",
      "68",
      "256",
      "2499",
      "2701",
      "2568,",
      "2568;2569",
      "2568,2569,2570,2571,2572,2573",
      "2568.0",
    ]) {
      expect(parseEgpYears(bad)).toBeNull();
    }
  });
});

describe("Thai short date and amount parsing", () => {
  it("parses Thai month abbreviations with a two-digit Buddhist year", () => {
    expect(parseThaiDate("20 ส.ค. 67")).toBe("2024-08-20");
    expect(parseThaiDate("28 พ.ค. 68")).toBe("2025-05-28");
    expect(parseThaiDate("1 ม.ค. 68")).toBe("2025-01-01");
    expect(parseThaiDate("3 ต.ค. 68")).toBe("2025-10-03");
    expect(parseThaiDate("15 ม.ค. 69")).toBe("2026-01-15");
    expect(parseThaiDate("2 ก.พ. 69")).toBe("2026-02-02");
    expect(parseThaiDate("31 ธ.ค. 69")).toBe("2026-12-31");
  });

  it("accepts four-digit Buddhist years, full Thai month names, no trailing dot and ISO dates", () => {
    expect(parseThaiDate("20 ส.ค. 2567")).toBe("2024-08-20");
    expect(parseThaiDate("20 สิงหาคม 2567")).toBe("2024-08-20");
    expect(parseThaiDate("28 พ.ค 68")).toBe("2025-05-28");
    expect(parseThaiDate("2025-05-28")).toBe("2025-05-28");
    expect(parseThaiDate(" 20  ส.ค.  67 ")).toBe("2024-08-20");
    expect(parseThaiDate("20 ส.ค. 67".normalize("NFD"))).toBe("2024-08-20");
  });

  it("returns null for '-', empty and impossible dates", () => {
    for (const bad of [null, undefined, 42, "", "-", "  ", "31 ก.พ. 68", "29 ก.พ. 66", "30 ก.พ. 68", "32 ม.ค. 68", "0 ม.ค. 68", "20 Foo 67", "20 ส.ค.", "20 ส.ค. 25677", "2025-02-30"]) {
      expect(parseThaiDate(bad)).toBeNull();
    }
  });

  it("parses numeric, textual and missing amounts", () => {
    expect(parseThaiAmount(1500000)).toBe(1500000);
    expect(parseThaiAmount("1650000.50")).toBe(1650000.5);
    expect(parseThaiAmount("1,650,000.50")).toBe(1650000.5);
    expect(parseThaiAmount("0")).toBe(0);
    for (const bad of [null, undefined, "", "-", " ", "abc", Number.NaN, Number.POSITIVE_INFINITY, {}]) {
      expect(parseThaiAmount(bad)).toBeNull();
    }
  });
});

describe("row normalisation", () => {
  it("maps upstream fields and drops geometry, location and winner tax ids", () => {
    const rows = FIXTURE_2568.data as Record<string, unknown>[];
    expect(normaliseEgpProject(rows[0])).toEqual({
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
    });
    expect(normaliseEgpProject(rows[1])).toMatchObject({
      projectId: "68019000002",
      buyerSub: "",
      announceDate: null,
      transactionDate: "2025-01-01",
      budgetThb: null,
      referencePriceThb: 420000,
      agreedPriceThb: 415000.25,
      province: "เชียงใหม่",
    });
  });

  it("handles missing contract lists, '-' values and invalid rows", () => {
    const empty = normaliseEgpProject({
      project_id: "1",
      project_name: "METFORMIN + SITAGLIPTIN 50/500 mg",
      transaction_date: "-",
      sum_price_agree: "-",
      contract: [],
    });
    expect(empty).toMatchObject({
      projectId: "1",
      projectName: "METFORMIN + SITAGLIPTIN 50/500 mg",
      transactionDate: null,
      agreedPriceThb: null,
      winners: [],
      buyer: "",
    });
    expect(normaliseEgpProject(null)).toBeNull();
    expect(normaliseEgpProject({})).toBeNull();
    expect(normaliseEgpProject({ project_money: 10 })).toBeNull();
  });
});

describe("GET /api/egp/contracts", () => {
  it("fetches each default fiscal year with the key as a query parameter and normalises the rows", async () => {
    fixNow();
    const { calls } = mockFetch(byYear());
    const response = await api("/api/egp/contracts?q=metformin");
    expect(response.status).toBe(200);
    const text = await response.text();
    const envelope = JSON.parse(text) as {
      data: EgpData;
      source: string;
      url: string;
      fetchedAt: string;
      total: number;
      truncated?: boolean;
      error?: string;
      cached?: boolean;
    };

    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call.url.startsWith(`${EGP_UPSTREAM_URL}?`)).toBe(true);
      const params = new URL(call.url).searchParams;
      expect(params.get("api-key")).toBe(API_KEY);
      expect(params.get("keyword")).toBe("metformin");
      expect(params.get("offset")).toBe("0");
      expect(params.get("limit")).toBe("100");
    }
    expect(calls.map((call) => new URL(call.url).searchParams.get("year"))).toEqual(["2568", "2569"]);

    expect(envelope.error).toBeUndefined();
    expect(envelope.source).toBe("Thai e-GP, DGA Open Government Data API (opend.data.go.th)");
    expect(envelope.source).toBe(EGP_SOURCE);
    expect(envelope.url).toBe("https://govspending.data.go.th/");
    expect(envelope.url).toBe(EGP_PUBLIC_URL);
    expect(envelope.fetchedAt).toBe("2026-12-21T05:00:00.000Z");
    expect(envelope.total).toBe(4);
    expect(envelope.truncated).toBeUndefined();
    expect(envelope.cached).toBeUndefined();

    expect(envelope.data.query).toBe("metformin");
    expect(envelope.data.years).toEqual([2568, 2569]);
    expect(envelope.data.byYear).toEqual([
      { year: 2568, total: 2, returned: 2, truncated: false },
      { year: 2569, total: 2, returned: 2, truncated: false },
    ]);
    expect(envelope.data.total).toBe(4);
    expect(envelope.data.returned).toBe(4);
    expect(envelope.data.truncated).toBe(false);
    expect(envelope.data.projects).toHaveLength(4);
    expect(envelope.data.projects[0].projectId).toBe("68019000001");
    expect(envelope.data.projects[1].transactionDate).toBe("2025-01-01");
    expect(envelope.data.projects[2]).toMatchObject({
      projectId: "68819000001",
      announceDate: "2025-10-03",
      transactionDate: "2026-01-15",
      agreedPriceThb: 875000.25,
      winners: [{ contractNo: "สข.789/2569", contractDate: "2026-01-15", priceThb: 875000.25 }],
    });
    expect(envelope.data.projects[3]).toMatchObject({
      projectName: "METFORMIN + SITAGLIPTIN 50/500 mg",
      transactionDate: null,
      referencePriceThb: null,
      agreedPriceThb: null,
      winners: [],
    });

    // Private or bulky upstream fields never reach the browser.
    for (const forbidden of ["geom", "project_location", "winner_tin", "contract_finish_date", "district", "subdistrict", "SYNTHETIC"]) {
      expect(text).not.toContain(forbidden);
    }
    expect(text).not.toContain("0105500000001");
    expect(text).not.toContain(API_KEY);
  });

  it("honours years, sorts and de-duplicates them, and encodes Thai keywords", async () => {
    fixNow();
    const { calls } = mockFetch(byYear());
    const response = await api(`/api/egp/contracts?q=${encodeURIComponent("ยาเม็ด")}&years=2569,2568,2569`);
    expect(response.status).toBe(200);
    const envelope = (await response.json()) as { data: EgpData };
    expect(calls.map((call) => new URL(call.url).searchParams.get("year"))).toEqual(["2568", "2569"]);
    expect(calls.map((call) => new URL(call.url).searchParams.get("keyword"))).toEqual(["ยาเม็ด", "ยาเม็ด"]);
    expect(envelope.data.query).toBe("ยาเม็ด");
    expect(envelope.data.years).toEqual([2568, 2569]);
  });

  it("fetches only the requested year when years has one value", async () => {
    fixNow();
    const { calls } = mockFetch(byYear());
    const response = await api("/api/egp/contracts?q=metformin&years=2569");
    expect(response.status).toBe(200);
    const envelope = (await response.json()) as { data: EgpData; total: number };
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0].url).searchParams.get("year")).toBe("2569");
    expect(envelope.total).toBe(2);
    expect(envelope.data.years).toEqual([2569]);
    expect(envelope.data.projects).toHaveLength(2);
  });

  it("marks truncated when the upstream total exceeds the rows returned", async () => {
    fixNow();
    const truncated2569 = { ...FIXTURE_2569, total: 316 };
    mockFetch((call) => {
      const year = new URL(call.url).searchParams.get("year");
      return { body: year === "2569" ? truncated2569 : FIXTURE_2568 };
    });
    const response = await api("/api/egp/contracts?q=metformin&years=2569");
    expect(response.status).toBe(200);
    const envelope = (await response.json()) as { data: EgpData; total: number; truncated?: boolean };
    expect(envelope.total).toBe(316);
    expect(envelope.truncated).toBe(true);
    expect(envelope.data.total).toBe(316);
    expect(envelope.data.returned).toBe(2);
    expect(envelope.data.truncated).toBe(true);
    expect(envelope.data.byYear).toEqual([{ year: 2569, total: 316, returned: 2, truncated: true }]);
    expect(envelope.data.projects).toHaveLength(2);
  });

  it("requests at most 100 rows per year and slices any extra rows", async () => {
    fixNow();
    const base = (FIXTURE_2569.data as Record<string, unknown>[])[0];
    const data = Array.from({ length: 105 }, (_, index) => ({
      ...base,
      project_id: `6881900${String(index).padStart(4, "0")}`,
    }));
    const { calls } = mockFetch(() => ({ body: { success: true, total: 105, data } }));
    const response = await api("/api/egp/contracts?q=metformin&years=2569");
    const envelope = (await response.json()) as { data: EgpData; total: number; truncated?: boolean };
    expect(new URL(calls[0].url).searchParams.get("limit")).toBe("100");
    expect(envelope.data.projects).toHaveLength(100);
    expect(envelope.data.returned).toBe(100);
    expect(envelope.total).toBe(105);
    expect(envelope.truncated).toBe(true);
  });

  it("reuses the 24 h response cache keyed without the secret", async () => {
    fixNow();
    const { calls } = mockFetch(byYear());
    const first = (await (await api("/api/egp/contracts?q=metformin&years=2568")).json()) as Record<string, unknown>;
    expect(calls).toHaveLength(1);

    const secondResponse = await api("/api/egp/contracts?q=%20Metformin%20&years=2568");
    expect(secondResponse.status).toBe(200);
    const second = (await secondResponse.json()) as Record<string, unknown>;
    expect(calls).toHaveLength(1);
    expect(second.cached).toBe(true);
    expect(second.fetchedAt).toBe(first.fetchedAt);
    expect(second.data).toEqual(first.data);
    expect(second.url).toBe(EGP_PUBLIC_URL);

    const key = egpResponseCacheKey("metformin", [2568]);
    expect(key).not.toContain(API_KEY);
    expect(key).not.toContain("api-key");
    const stored = fakeCache.store.get(key);
    expect(stored).toBeDefined();
    expect(stored!.headers.get("cache-control")).toContain("max-age=86400");
    for (const cacheKey of fakeCache.store.keys()) {
      expect(cacheKey).not.toContain(API_KEY);
      expect(cacheKey).not.toContain("api-key");
    }
    for (const cached of fakeCache.store.values()) {
      expect(await cached.clone().text()).not.toContain(API_KEY);
    }
  });

  it("does not cache error envelopes", async () => {
    fixNow();
    let fail = true;
    const { calls } = mockFetch(() => {
      if (fail) return { status: 500, body: { message: "temporary" } };
      return { body: FIXTURE_2569 };
    });
    const first = await api("/api/egp/contracts?q=metformin&years=2569");
    expect(first.status).toBe(500);
    fail = false;
    const second = await api("/api/egp/contracts?q=metformin&years=2569");
    expect(second.status).toBe(200);
    expect(calls).toHaveLength(2);
    expect(fakeCache.store.has(egpResponseCacheKey("metformin", [2569]))).toBe(true);
  });
});

describe("validation, secrets and upstream errors", () => {
  it("rejects invalid q and years with 400 before any upstream call", async () => {
    const { fetchMock } = mockFetch(byYear());
    for (const [path, code] of [
      ["/api/egp/contracts", "INVALID_QUERY"],
      ["/api/egp/contracts?q=a", "INVALID_QUERY"],
      ["/api/egp/contracts?q=%3Cscript%3E", "INVALID_QUERY"],
      ["/api/egp/contracts?q=api-key%3Dabc", "INVALID_QUERY"],
      ["/api/egp/contracts?q=metformin&years=abc", "INVALID_YEARS"],
      ["/api/egp/contracts?q=metformin&years=2499", "INVALID_YEARS"],
      ["/api/egp/contracts?q=metformin&years=2568,2569,2570,2571,2572,2573", "INVALID_YEARS"],
    ]) {
      const response = await api(path);
      expect(response.status, path).toBe(400);
      const envelope = (await response.json()) as {
        data: null;
        source: string;
        url: string;
        status: number;
        errorCode: string;
        error: string;
        fetchedAt: string;
      };
      expect(envelope.data, path).toBeNull();
      expect(envelope.errorCode, path).toBe(code);
      expect(envelope.status, path).toBe(400);
      expect(envelope.source, path).toBe(EGP_SOURCE);
      expect(envelope.url, path).toBe(EGP_PUBLIC_URL);
      expect(typeof envelope.fetchedAt, path).toBe("string");
      expect(envelope.error.length, path).toBeGreaterThan(0);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 503 'e-GP service not configured' when OPEND_API_KEY is missing or blank", async () => {
    const { fetchMock } = mockFetch(byYear());
    for (const env of [
      { ALLOWED_ORIGINS: ENV.ALLOWED_ORIGINS },
      { ...ENV, OPEND_API_KEY: "" },
      { ...ENV, OPEND_API_KEY: "   " },
      { EPO_OPS_KEY: "k", EPO_OPS_SECRET: "s" },
    ] as WorkerEnv[]) {
      const response = await api("/api/egp/contracts?q=metformin", {}, env);
      expect(response.status).toBe(503);
      const envelope = (await response.json()) as {
        data: null;
        error: string;
        errorCode: string;
        status: number;
        source: string;
        url: string;
      };
      expect(envelope.data).toBeNull();
      expect(envelope.error).toBe("e-GP service not configured");
      expect(envelope.errorCode).toBe("EGP_NOT_CONFIGURED");
      expect(envelope.status).toBe(503);
      expect(envelope.source).toBe(EGP_SOURCE);
      expect(envelope.url).toBe(EGP_PUBLIC_URL);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns an error envelope with the upstream 4xx status and never forwards the body", async () => {
    const upstreamBody = JSON.stringify({ success: false, message: `invalid api-key ${API_KEY} for year 2568` });
    mockFetch(() => ({ status: 400, raw: upstreamBody }));
    const response = await api("/api/egp/contracts?q=metformin&years=2568");
    expect(response.status).toBe(400);
    const text = await response.text();
    const envelope = JSON.parse(text) as { data: null; status: number; errorCode: string; error: string; url: string };
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(400);
    expect(envelope.errorCode).toBe("EGP_UPSTREAM_ERROR");
    expect(envelope.error).toBe("e-GP upstream returned HTTP 400");
    expect(envelope.url).toBe(EGP_PUBLIC_URL);
    expect(text).not.toContain(API_KEY);
    expect(text).not.toContain("invalid api-key");
  });

  it("returns an error envelope with the upstream 5xx status", async () => {
    mockFetch(() => ({ status: 503, raw: "upstream down" }));
    const response = await api("/api/egp/contracts?q=metformin&years=2568");
    expect(response.status).toBe(503);
    const text = await response.text();
    const envelope = JSON.parse(text) as { status: number; errorCode: string; error: string };
    expect(envelope.status).toBe(503);
    expect(envelope.errorCode).toBe("EGP_UPSTREAM_ERROR");
    expect(envelope.error).toBe("e-GP upstream returned HTTP 503");
    expect(text).not.toContain("upstream down");
  });

  it("maps upstream 429 to a 429 envelope with Retry-After and no body echo", async () => {
    mockFetch(() => ({ status: 429, raw: `quota exceeded for ${API_KEY}`, headers: { "retry-after": "120" } }));
    const response = await api("/api/egp/contracts?q=metformin&years=2568");
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("120");
    const text = await response.text();
    const envelope = JSON.parse(text) as { status: number; errorCode: string; retryAfterSeconds: number; error: string };
    expect(envelope.status).toBe(429);
    expect(envelope.errorCode).toBe("EGP_RATE_LIMITED");
    expect(envelope.retryAfterSeconds).toBe(120);
    expect(envelope.error).toContain("rate limit");
    expect(text).not.toContain(API_KEY);
    expect(text).not.toContain("quota exceeded");
  });

  it("omits retryAfterSeconds for a 429 without Retry-After", async () => {
    mockFetch(() => ({ status: 429, body: { message: "slow down" } }));
    const response = await api("/api/egp/contracts?q=metformin&years=2568");
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBeNull();
    const envelope = (await response.json()) as { errorCode: string; retryAfterSeconds?: number };
    expect(envelope.errorCode).toBe("EGP_RATE_LIMITED");
    expect(envelope.retryAfterSeconds).toBeUndefined();
  });

  it("rejects success:false, missing data, invalid JSON and network failures without echoing the request", async () => {
    const cases: Array<{ name: string; reply: MockReply | Error; status: number; code: string; error: string }> = [
      {
        name: "success false",
        reply: { status: 200, raw: JSON.stringify({ success: false, message: `bad key ${API_KEY}` }) },
        status: 502,
        code: "EGP_BAD_RESPONSE",
        error: "e-GP upstream rejected the request",
      },
      {
        name: "missing data",
        reply: { status: 200, body: { success: true, total: 0 } },
        status: 502,
        code: "EGP_BAD_RESPONSE",
        error: "e-GP upstream response has no data list",
      },
      {
        name: "invalid json",
        reply: { status: 200, raw: `not json ${API_KEY}` },
        status: 502,
        code: "EGP_BAD_RESPONSE",
        error: "e-GP upstream returned invalid JSON",
      },
      {
        name: "network error",
        reply: new Error(`connect failed for ${egpUpstreamUrl(2568, "metformin", API_KEY)}`),
        status: 502,
        code: "EGP_NETWORK_ERROR",
        error: "e-GP upstream network error",
      },
    ];
    for (const item of cases) {
      vi.unstubAllGlobals();
      vi.stubGlobal("caches", { default: fakeCache });
      const fetchMock = vi.fn(async () => {
        if (item.reply instanceof Error) throw item.reply;
        const body = item.reply.raw ?? JSON.stringify(item.reply.body);
        return new Response(body, { status: item.reply.status ?? 200 });
      });
      vi.stubGlobal("fetch", fetchMock);
      const response = await api("/api/egp/contracts?q=metformin&years=2568");
      const text = await response.text();
      const envelope = JSON.parse(text) as { data: null; status: number; errorCode: string; error: string; url: string };
      expect(response.status, item.name).toBe(item.status);
      expect(envelope.data, item.name).toBeNull();
      expect(envelope.status, item.name).toBe(item.status);
      expect(envelope.errorCode, item.name).toBe(item.code);
      expect(envelope.error, item.name).toBe(item.error);
      expect(envelope.url, item.name).toBe(EGP_PUBLIC_URL);
      expect(text, item.name).not.toContain(API_KEY);
      expect(text, item.name).not.toContain("api-key");
    }
  });

  it("never writes the key to a response, cache or console log", async () => {
    fixNow();
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((name) =>
      vi.spyOn(console, name).mockImplementation(() => undefined),
    );
    const { calls } = mockFetch(byYear());
    const ok = await api("/api/egp/contracts?q=metformin");
    const okText = await ok.text();
    expect(okText).not.toContain(API_KEY);
    expect(calls[0].url).toContain(`api-key=${API_KEY}`);

    // Force a fresh request so an upstream error path also runs.
    resetWorkerStateForTests();
    fakeCache = new FakeCache();
    vi.stubGlobal("caches", { default: fakeCache });
    vi.unstubAllGlobals();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(`echo ${API_KEY}`, { status: 500 })));
    const failed = await api("/api/egp/contracts?q=metformin&years=2570");
    const failedText = await failed.text();
    expect(failedText).not.toContain(API_KEY);

    for (const response of [okText, failedText]) expect(response).not.toContain(API_KEY);
    for (const key of fakeCache.store.keys()) expect(key).not.toContain(API_KEY);
    for (const spy of spies) {
      for (const args of spy.mock.calls) {
        expect(args.map((arg) => String(arg)).join(" ")).not.toContain(API_KEY);
      }
    }
  });
});

describe("Worker routing, CORS and rate limit reuse", () => {
  it("handles the route with trailing slash, allows GET only and leaves EPO routes intact", async () => {
    fixNow();
    mockFetch(byYear());
    expect((await api("/api/egp/contracts/?q=metformin&years=2568")).status).toBe(200);
    const post = await api("/api/egp/contracts?q=metformin", { method: "POST" });
    expect(post.status).toBe(405);
    expect(post.headers.get("allow")).toBe("GET, OPTIONS");
    expect((await api("/api/egp/other?q=metformin")).status).toBe(404);
    expect((await api("/api/epo/family/not-a-patent")).status).toBe(400);
  });

  it("reuses the CORS allowlist for preflight, allowed and disallowed origins", async () => {
    mockFetch(byYear());
    const preflight = await api("/api/egp/contracts?q=metformin", {
      method: "OPTIONS",
      headers: { origin: "https://app.example.test", "access-control-request-method": "GET" },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe("https://app.example.test");
    expect(preflight.headers.get("access-control-allow-origin")).not.toBe("*");

    const allowed = await api("/api/egp/contracts?q=metformin&years=2568", {
      headers: { origin: "https://app.example.test" },
    });
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("access-control-allow-origin")).toBe("https://app.example.test");
    expect(allowed.headers.get("access-control-expose-headers")).toBe("Retry-After");

    const denied = await api("/api/egp/contracts?q=metformin", { headers: { origin: "https://evil.example.test" } });
    expect(denied.status).toBe(403);
    expect(denied.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("applies the per-IP rate limit to /api/egp/contracts", async () => {
    fixNow();
    mockFetch(byYear());
    const env: WorkerEnv = { ...ENV, RATE_LIMIT_MAX: "2", RATE_LIMIT_WINDOW_SECONDS: "30" };
    const headers = { "cf-connecting-ip": "198.51.100.44" };
    expect((await api("/api/egp/contracts?q=metformin&years=2568", { headers }, env)).status).toBe(200);
    expect((await api("/api/egp/contracts?q=metformin&years=2569", { headers }, env)).status).toBe(200);
    const limited = await api("/api/egp/contracts?q=metformin&years=2568", { headers }, env);
    expect(limited.status).toBe(429);
    const envelope = (await limited.json()) as { errorCode: string; status: number; retryAfterSeconds: number };
    expect(envelope.errorCode).toBe("RATE_LIMITED");
    expect(envelope.status).toBe(429);
    expect(envelope.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("handleEgpContractsRequest rejects a malformed URL safely", async () => {
    const envelope = await handleEgpContractsRequest("not a url", ENV);
    expect(envelope.status).toBe(400);
    expect(envelope.errorCode).toBe("INVALID_REQUEST");
    expect(envelope.url).toBe(EGP_PUBLIC_URL);
  });
});
