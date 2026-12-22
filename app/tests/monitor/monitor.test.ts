import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, configureFetcher, resetFetcher } from "../../src/lib/live/fetcher";
import {
  addWatch,
  fetchReport,
  fetchReportIndex,
  fetchWatchList,
  formatMonitorDate,
  formatReportDay,
  isSafeHttpUrl,
  MONITOR_NOT_CONFIGURED,
  nextRunForItem,
  providerLabel,
  reportPath,
  reportsPath,
  runPath,
  sanitiseReportItems,
  sanitiseSections,
  validateWatchForm,
  watchPath,
  localiseDates,
} from "../../src/lib/monitor";
import { MONITOR_STRINGS, t, weekdayKey } from "../../src/lib/strings/monitor";

const BASE = "https://market-window-live-api.example.workers.dev";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

const ITEM = {
  id: "metformin",
  ingredient: "metformin",
  rxcui: "6809",
  frequency: "weekly" as const,
  weekday: 1,
  createdAt: "2026-12-21T00:00:00.000Z",
  expiresAt: "2027-01-20T00:00:00.000Z",
  lastRunAt: null,
  lastReportDate: null,
  nextRunAt: "2026-12-27T23:00:00.000Z",
};

const REPORT = {
  id: "metformin",
  ingredient: "metformin",
  date: "2026-12-21",
  generatedAt: "2026-12-21T23:05:00.000Z",
  providers: { research: { provider: "gemini", model: "gemini-test" }, writer: { provider: "typhoon", model: "typhoon-test" } },
  callCount: 2,
  droppedCount: 1,
  skipped: false,
  sections: {
    marketTrend: [
      {
        text: "ยอดใช้เพิ่มขึ้น 25%",
        textEn: "Volume rose 25%.",
        sources: [
          { url: "https://api.fda.gov/drug/orangebook.json?search=metformin", label: "openFDA Orange Book", kind: "official" as const },
          { url: "https://news.example.test/a", label: "News A", kind: "web" as const },
        ],
      },
    ],
    patentTrend: [],
    summary: [],
    nextActions: [],
  },
  errors: [],
};

describe("monitor form validation", () => {
  it("accepts daily and weekly inputs and normalises them", () => {
    expect(validateWatchForm({ ingredient: "  metformin ", frequency: "daily", weekday: 3 })).toEqual({
      ok: true,
      value: { ingredient: "metformin", frequency: "daily", weekday: null },
    });
    expect(validateWatchForm({ ingredient: "apixaban", frequency: "weekly", weekday: "1" })).toEqual({
      ok: true,
      value: { ingredient: "apixaban", frequency: "weekly", weekday: 1 },
    });
    expect(validateWatchForm({ ingredient: "apixaban", frequency: "weekly", weekday: 0 })).toEqual({
      ok: true,
      value: { ingredient: "apixaban", frequency: "weekly", weekday: 0 },
    });
  });

  it("reports field-specific errors", () => {
    expect(validateWatchForm({ ingredient: "m", frequency: "daily", weekday: null })).toEqual({ ok: false, errorKey: "monErrIngredient" });
    expect(validateWatchForm({ ingredient: "   ", frequency: "daily", weekday: null })).toEqual({ ok: false, errorKey: "monErrIngredient" });
    expect(validateWatchForm({ ingredient: "x".repeat(81), frequency: "daily", weekday: null })).toEqual({ ok: false, errorKey: "monErrIngredient" });
    expect(validateWatchForm({ ingredient: "metformin", frequency: "monthly", weekday: null })).toEqual({ ok: false, errorKey: "monErrFrequency" });
    expect(validateWatchForm({ ingredient: "metformin", frequency: "weekly", weekday: null })).toEqual({ ok: false, errorKey: "monErrWeekday" });
    expect(validateWatchForm({ ingredient: "metformin", frequency: "weekly", weekday: 7 })).toEqual({ ok: false, errorKey: "monErrWeekday" });
    expect(validateWatchForm({ ingredient: "metformin", frequency: "weekly", weekday: 1.5 })).toEqual({ ok: false, errorKey: "monErrWeekday" });
  });
});

describe("monitor link safety and report sanitising", () => {
  it("allows only absolute http(s) URLs", () => {
    expect(isSafeHttpUrl("https://example.test/a")).toBe(true);
    expect(isSafeHttpUrl("http://example.test/a")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeHttpUrl("ftp://example.test/a")).toBe(false);
    expect(isSafeHttpUrl("/relative/path")).toBe(false);
    expect(isSafeHttpUrl("//example.test/a")).toBe(false);
    expect(isSafeHttpUrl("not a url")).toBe(false);
    expect(isSafeHttpUrl(42)).toBe(false);
  });

  it("drops items without safe sources, unknown kinds and unsafe links; keeps text as plain strings", () => {
    const items = sanitiseReportItems([
      {
        text: "<script>alert(1)</script>",
        textEn: "English",
        sources: [
          { url: "https://official.example.test/a", label: "Official", kind: "official" },
          { url: "javascript:alert(1)", label: "Bad", kind: "web" },
          { url: "https://web.example.test/b", label: "Web", kind: "web" },
          { url: "https://web.example.test/c", label: "Unknown kind", kind: "other" },
        ],
      },
      { text: "No sources", textEn: "No sources", sources: [] },
      { text: "Only unsafe", textEn: "Only unsafe", sources: [{ url: "javascript:alert(1)", label: "Bad", kind: "web" }] },
      { text: "", textEn: "", sources: [{ url: "https://a.example.test", label: "A", kind: "web" }] },
      null,
      "not an object",
      { text: "Missing label", textEn: "Missing label", sources: [{ url: "https://a.example.test/x", label: "", kind: "web" }] },
    ]);
    expect(items).toHaveLength(2);
    expect(items[0].text).toBe("<script>alert(1)</script>");
    expect(items[0].sources.map((source) => source.url)).toEqual(["https://official.example.test/a", "https://web.example.test/b"]);
    expect(items[1].sources[0].label).toBe("https://a.example.test/x");
  });

  it("sanitises all four sections and tolerates missing input", () => {
    expect(sanitiseSections(null)).toEqual({ marketTrend: [], patentTrend: [], summary: [], nextActions: [] });
    const safe = sanitiseSections({
      marketTrend: REPORT.sections.marketTrend,
      patentTrend: "bad",
      summary: [{ text: "สรุป", textEn: "Summary", sources: [{ url: "https://web.example.test/s", label: "S", kind: "web" }] }],
    });
    expect(safe.marketTrend).toHaveLength(1);
    expect(safe.patentTrend).toEqual([]);
    expect(safe.nextActions).toEqual([]);
    expect(safe.summary).toHaveLength(1);
  });
});

describe("monitor formatting helpers", () => {
  it("formats provider labels and dates", () => {
    expect(providerLabel({ provider: "gemini", model: "gemini-test" }, "en")).toBe("gemini (gemini-test)");
    expect(providerLabel(null, "en")).toBe("not recorded");
    expect(providerLabel(null, "th")).toBe("ไม่มีข้อมูล");

    const en = formatMonitorDate("2026-12-21T23:00:00.000Z", "en");
    expect(en).toContain("06:00");
    expect(en).toContain("22");
    const th = formatMonitorDate("2026-12-21T23:00:00.000Z", "th");
    expect(th).toContain("06:00");
    expect(th).toContain("2569");
    expect(formatMonitorDate(null, "en")).toBe("");
    expect(formatMonitorDate("not-a-date", "en")).toBe("not-a-date");
    expect(formatReportDay("2026-12-21", "en")).toContain("2026");
    expect(formatReportDay("2026-12-21", "th")).toContain("2569");
    expect(formatReportDay("bad", "en")).toBe("bad");
  });

  it("computes next run in UTC 23:00 and prefers the server value", () => {
    const now = new Date("2026-12-21T10:00:00.000Z"); // Monday
    expect(nextRunForItem({ frequency: "daily", weekday: null }, now)).toBe("2026-12-21T23:00:00.000Z");
    expect(nextRunForItem({ frequency: "daily", weekday: null }, new Date("2026-12-21T23:00:00.000Z"))).toBe("2026-12-22T23:00:00.000Z");
    expect(nextRunForItem({ frequency: "weekly", weekday: 3 }, now)).toBe("2026-12-22T23:00:00.000Z");
    expect(nextRunForItem({ frequency: "weekly", weekday: null }, now)).toBe("2026-12-27T23:00:00.000Z");
    expect(nextRunForItem({ frequency: "weekly", weekday: 1, nextRunAt: "2026-12-27T23:00:00.000Z" }, now)).toBe("2026-12-27T23:00:00.000Z");
  });

  it("builds encoded API paths", () => {
    expect(watchPath()).toBe("/api/monitor/watch");
    expect(reportsPath("metformin")).toBe("/api/monitor/reports/metformin");
    expect(reportPath("metformin", "2026-12-21")).toBe("/api/monitor/reports/metformin/2026-12-21");
    expect(runPath("a/b")).toBe("/api/monitor/run/a%2Fb");
  });
});

describe("monitor strings", () => {
  it("has both languages for every key and the required AI notice", () => {
    for (const [key, entry] of Object.entries(MONITOR_STRINGS)) {
      expect(key.startsWith("mon")).toBe(true);
      expect(entry.en.trim().length).toBeGreaterThan(0);
      expect(entry.th.trim().length).toBeGreaterThan(0);
      expect(entry.en).not.toContain("—");
      expect(entry.th).not.toContain("—");
      expect(entry.en).not.toContain("·");
      expect(entry.th).not.toContain("·");
    }
    expect(t("monNotice", {}, "th")).toBe("สรุปโดย AI จากแหล่งที่อ้างอิง โปรดตรวจสอบก่อนใช้ตัดสินใจ");
    expect(t("monNotice", {}, "en")).toMatch(/AI summary from cited sources/i);
    expect(t("monLimits", { maxActive: 10, addPerIp: 2, ttlDays: 30 }, "en")).toContain("10");
    expect(t("monWeekdayOn", { day: "Monday" }, "en")).toBe("Weekly on Monday at 06:00 Bangkok time");
    expect(weekdayKey(1)).toBe("monWeekday1");
    expect(weekdayKey(7)).toBe("monWeekday0");
  });
});

describe("monitor API client", () => {
  beforeEach(() => {
    resetFetcher();
    clearCache();
    configureFetcher({ now: () => new Date("2026-12-21T23:30:00.000Z"), sleep: async () => {} });
    vi.stubEnv("VITE_MW_API_BASE", BASE);
  });

  afterEach(() => {
    resetFetcher();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns a local error envelope without fetching when the API base is unset", async () => {
    vi.stubEnv("VITE_MW_API_BASE", "");
    const fetchMock = vi.fn();
    configureFetcher({ fetchImpl: fetchMock });
    const watch = await fetchWatchList();
    expect(watch.error).toBe(MONITOR_NOT_CONFIGURED);
    expect(watch.data).toBeNull();
    const added = await addWatch({ ingredient: "metformin", frequency: "daily", weekday: null });
    expect(added.error).toBe(MONITOR_NOT_CONFIGURED);
    const report = await fetchReport("metformin", "2026-12-21");
    expect(report.error).toBe(MONITOR_NOT_CONFIGURED);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("unwraps the worker envelope for watch list, report index and a report", async () => {
    const fetchMock = vi.fn(async (input: string) => {
      if (input.endsWith("/api/monitor/watch")) {
        return jsonResponse({
          data: { items: [ITEM], limits: { maxActive: 10, activeCount: 1, addPerIpPerDay: 2, ttlDays: 30 } },
          source: "Market Window monitor",
          url: `${BASE}/api/monitor/watch`,
          fetchedAt: "2026-12-21T23:30:00.000Z",
        });
      }
      if (input.endsWith("/api/monitor/reports/metformin")) {
        return jsonResponse({
          data: { id: "metformin", latest: REPORT, history: [{ date: "2026-12-21", generatedAt: REPORT.generatedAt, callCount: 2, droppedCount: 1, skipped: false, providers: REPORT.providers }] },
          source: "Market Window monitor",
          url: `${BASE}/api/monitor/reports/metformin`,
          fetchedAt: "2026-12-21T23:30:00.000Z",
        });
      }
      return jsonResponse({
        data: REPORT,
        source: "Market Window monitor",
        url: `${BASE}/api/monitor/reports/metformin/2026-12-21`,
        fetchedAt: "2026-12-21T23:30:00.000Z",
      });
    });
    configureFetcher({ fetchImpl: fetchMock });

    const watch = await fetchWatchList();
    expect(watch.error).toBeUndefined();
    expect(watch.data?.items).toHaveLength(1);
    expect(watch.data?.limits?.maxActive).toBe(10);

    const index = await fetchReportIndex("metformin");
    expect(index.data?.latest?.date).toBe("2026-12-21");
    expect(index.data?.history).toHaveLength(1);

    const report = await fetchReport("metformin", "2026-12-21");
    expect(report.data?.sections.marketTrend).toHaveLength(1);
    expect(report.data?.providers.writer?.provider).toBe("typhoon");
  });

  it("propagates worker error envelopes without treating them as data", async () => {
    configureFetcher({
      fetchImpl: async () =>
        jsonResponse(
          {
            data: null,
            source: "Market Window monitor",
            url: `${BASE}/api/monitor/reports/metformin/2026-12-20`,
            fetchedAt: "2026-12-21T23:30:00.000Z",
            error: "Report not found",
            status: 404,
            errorCode: "REPORT_NOT_FOUND",
          },
          404,
        ),
    });
    // fetchJson turns HTTP 404 into an error envelope; errorCode is preserved from the body.
    const report = await fetchReport("metformin", "2026-12-20");
    expect(report.data).toBeNull();
    expect(report.error).toContain("404");
  });

  it("POSTs JSON for addWatch and surfaces validation errors", async () => {
    const calls: Array<{ url: string; method?: string; body?: string; contentType: string | null }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = typeof input === "string" ? input : input.toString();
      calls.push({ url, method: init?.method, body: typeof init?.body === "string" ? init.body : undefined, contentType: new Headers(init?.headers).get("content-type") });
      if (calls.length === 1) {
        return jsonResponse({
          data: { item: ITEM, existing: false, limits: { maxActive: 10, addPerIpPerDay: 2, ttlDays: 30, activeCount: 1, addedToday: 1 } },
          source: "Market Window monitor",
          url: `${BASE}/api/monitor/watch`,
          fetchedAt: "2026-12-21T23:30:00.000Z",
        });
      }
      return jsonResponse(
        {
          data: null,
          source: "Market Window monitor",
          url: `${BASE}/api/monitor/watch`,
          fetchedAt: "2026-12-21T23:30:00.000Z",
          error: "Daily add limit reached",
          status: 429,
          errorCode: "ADD_LIMIT_REACHED",
        },
        429,
      );
    });
    configureFetcher({ fetchImpl: fetchMock });
    vi.stubGlobal("fetch", fetchMock);

    const ok = await addWatch({ ingredient: "metformin", frequency: "weekly", weekday: 1 });
    expect(ok.data?.item.id).toBe("metformin");
    expect(ok.data?.existing).toBe(false);
    expect(calls[0].url).toBe(`${BASE}/api/monitor/watch`);
    expect(calls[0].method).toBe("POST");
    expect(calls[0].contentType).toContain("application/json");
    expect(JSON.parse(calls[0].body ?? "{}")).toEqual({ ingredient: "metformin", frequency: "weekly", weekday: 1 });

    const limited = await addWatch({ ingredient: "apixaban", frequency: "daily", weekday: null });
    expect(limited.data).toBeNull();
    expect(limited.error).toContain("Daily add limit reached");
    expect(limited.errorCode).toBe("ADD_LIMIT_REACHED");
    expect(limited.status).toBe(429);
  });
});

describe("localiseDates", () => {
  it("writes ISO dates in the page format on one line and leaves identifiers alone", () => {
    expect(localiseDates("expires 2031-02-24.", "en")).toBe("expires 24 Feb 2031.");
    expect(localiseDates("หมดอายุ 2031-02-24", "th")).toContain(" 2574");
    expect(localiseDates("ID-2031-02-24", "en")).toBe("ID-2031-02-24");
  });
});
