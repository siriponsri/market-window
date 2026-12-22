import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "../../app/src/lib/live/fetcher";
import { handleRequest, resetWorkerStateForTests } from "../src/index";
import { LlmError, type LlmProvider } from "../src/llm";
import { METERED_MODEL, openRouterEstimate } from "../src/llm/openrouter";
import { mockLedger } from "./monitor-ledger-fixture";
import { computeDiff } from "../src/monitor/diff";
import { handleScheduled, handleMonitorRequest, MONITOR_SOURCE } from "../src/monitor/handler";
import { KEY, kvGetJson, readLimits } from "../src/monitor/kv";
import type { MonitorReport, MonitorSnapshot, SnapshotDiff, SnapshotEgp, WatchItem } from "../src/monitor/model";
import { mockConfiguredProvider, runMonitorItem, runScheduledMonitor, writerUserPrompt, type RunDeps } from "../src/monitor/report";
import {
  addWatchItem,
  getWatchItem,
  listReports,
  listWatchItems,
  nextRunAt,
  selectDueItems,
} from "../src/monitor/store";
import { extractNumbers, parseWriterJson, validateWriterOutput } from "../src/monitor/validate";
import { writerView } from "../src/monitor/writer-view";
import type { KvStore, WorkerEnv } from "../src/types";

class MemoryKV implements KvStore {
  store = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.store.has(key) ? (this.store.get(key) as string) : null;
  }

  async put(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<{
    keys: Array<{ name: string }>;
    list_complete: boolean;
    cursor?: string;
  }> {
    const prefix = options?.prefix ?? "";
    const keys = [...this.store.keys()]
      .filter((key) => key.startsWith(prefix))
      .sort()
      .map((name) => ({ name }));
    return { keys, list_complete: true };
  }
}

const NOW = new Date("2026-12-21T23:00:00.000Z");

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

const RX = {
  metformin: { rxcui: "6809", name: "metformin" },
  apixaban: { rxcui: "1364430", name: "apixaban" },
  semaglutide: { rxcui: "1991302", name: "semaglutide" },
} as Record<string, { rxcui: string; name: string }>;

function mockRxNav() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes("/approximateTerm.json")) {
      const term = (new URL(url).searchParams.get("term") ?? "").trim().toLowerCase();
      const hit = RX[term];
      return jsonResponse({ approximateGroup: { candidate: hit ? [{ rxcui: hit.rxcui, name: hit.name, score: "100", rank: "1" }] : [] } });
    }
    const props = /\/rxcui\/(\d+)\/properties\.json/.exec(url);
    if (props) {
      const entry = Object.values(RX).find((item) => item.rxcui === props[1]);
      return jsonResponse(entry ? { properties: { rxcui: entry.rxcui, name: entry.name, tty: "IN" } } : {});
    }
    return jsonResponse({}, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function envWith(kv: KvStore, extra: Partial<WorkerEnv> = {}): WorkerEnv {
  const env: WorkerEnv = { MONITOR_KV: kv, ALLOWED_ORIGINS: "https://app.example.test", ...extra };
  if (!("MONITOR_LEDGER" in extra)) env.MONITOR_LEDGER = mockLedger(env);
  return env;
}

function emptySnapshot(query = "metformin", now = NOW): MonitorSnapshot {
  return {
    fetchedAt: now.toISOString(),
    query,
    orangeBook: null,
    trials: null,
    nhs: null,
    egp: null,
    thaiPrice: [],
    officialSources: [{ url: "https://api.fda.gov/drug/orangebook.json?search=metformin", label: "openFDA Orange Book" }],
    errors: [],
  };
}

function richSnapshot(now = NOW): MonitorSnapshot {
  const snapshot = emptySnapshot("metformin", now);
  snapshot.orangeBook = {
    total: 12,
    rld: { brandName: "Glucophage", application: "NDA 020357", sponsorName: "Example Pharma", strengths: ["500 mg"] },
    patents: [
      { patentNumber: "US9000001", expirationDate: "2027-06-15", drugSubstance: true, drugProduct: false, useCodes: ["U-1234"] },
      { patentNumber: "US9000002", expirationDate: "2035-01-01", drugSubstance: false, drugProduct: true, useCodes: [] },
    ],
    exclusivities: [{ code: "NCE", expirationDate: "2028-03-01" }],
    andaHolders: [
      { application: "ANDA 211111", applicationNumber: "211111", sponsorName: "Generic Co", approvalDate: "2026-11-02", strengths: ["500 mg"] },
    ],
    approvedAndaHolderCount: 1,
  };
  snapshot.trials = {
    total: 40,
    recruitingCount: 7,
    studies: [
      { nctId: "NCT00000001", title: "Metformin trial one", status: "RECRUITING", sponsor: "University", startDate: "2026-01-01", completionDate: "2027-01-01" },
      { nctId: "NCT00000002", title: "Metformin trial two", status: "COMPLETED", sponsor: "University", startDate: "2024-01-01", completionDate: "2025-01-01" },
    ],
  };
  snapshot.nhs = {
    latestPeriod: "2026-10",
    isProvisional: false,
    months: [
      { period: "2026-09", total: 1000 },
      { period: "2026-10", total: 1250 },
    ],
    topVmps: [
      { snomedCode: "123", name: "Metformin 500 mg tablets", unitName: "tablet", latestPeriod: "2026-10", latestQuantity: 1250, changePct: 25 },
    ],
  };
  snapshot.egp = {
    total: 2,
    returned: 2,
    projects: [
      {
        projectId: "P-1",
        projectName: "Metformin purchase",
        buyer: "Hospital A",
        transactionDate: "2026-10-05",
        agreedPriceThb: 145000,
        status: "contracted",
        winners: ["Winner A"],
        contractNos: ["C-1"],
      },
      {
        projectId: "P-2",
        projectName: "Metformin purchase 2",
        buyer: "Hospital B",
        transactionDate: "2026-11-09",
        agreedPriceThb: 99000.5,
        status: "contracted",
        winners: ["Winner B"],
        contractNos: ["C-2"],
      },
    ],
  };
  snapshot.thaiPrice = [
    { id: "mp-1", nameEn: "Metformin", strength: "500 mg", dosageForm: "tablet", unit: "tablet", priceThb: 1.25, match: "exact", rank: 1 },
  ];
  snapshot.officialSources.push(
    { url: "https://clinicaltrials.gov/api/v2/studies?query.intr=metformin", label: "ClinicalTrials.gov (API v2)" },
    { url: "https://opendata.nhsbsa.net/api/3/action/package_show?id=finalised-secondary-care-medicines-data-scmd-with-indicative-price", label: "NHS England SCMD (NHSBSA)" },
    { url: "https://govspending.data.go.th/", label: "Thai e-GP, DGA Open Government Data API" },
    { url: "https://market-window.srihangpiboon-siri.workers.dev/thai/median-prices-20261116.json", label: "Thai MOPH median drug prices (16 Nov 2026)" },
  );
  return snapshot;
}

const WEB_URL = "https://news.example.test/metformin-2026";

function fakeWriter(output: unknown, calls?: { count: number }): LlmProvider {
  return {
    id: "typhoon",
    model: "writer-model",
    supportsResearch: true,
    async complete() {
      if (calls) calls.count += 1;
      return typeof output === "string" ? output : JSON.stringify(output);
    },
    async research() {
      return { text: "", sources: [] };
    },
  };
}

function fakeResearch(text = "Metformin market grew 25 percent in Thailand in 2026 according to 2026 news.", sources = [{ url: WEB_URL, title: "Metformin market news" }]): { provider: LlmProvider; calls: { count: number } } {
  const calls = { count: 0 };
  return {
    calls,
    provider: {
      id: "openrouter",
      model: METERED_MODEL,
      supportsResearch: true,
      async complete() {
        return "";
      },
      async research() {
        calls.count += 1;
        return { text, sources };
      },
    },
  };
}

function validWriterOutput(officialUrl = "https://api.fda.gov/drug/orangebook.json?search=metformin") {
  return {
    marketTrend: [
      {
        text: "ยอดใช้เมทฟอร์มินในอังกฤษเพิ่มขึ้น 25% ในเดือนตุลาคม 2026",
        textEn: "NHS metformin volume rose 25% in October 2026.",
        sources: [{ url: officialUrl, label: "openFDA Orange Book", kind: "official" }],
      },
    ],
    patentTrend: [
      {
        text: "สิทธิบัตร US9000001 จะหมดอายุวันที่ 15 มิถุนายน 2027",
        textEn: "Patent US9000001 expires on 15 June 2027.",
        sources: [{ url: "https://api.fda.gov/drug/orangebook.json?search=metformin", label: "openFDA Orange Book", kind: "official" }],
      },
    ],
    summary: [
      {
        text: "มีข่าวตลาดเว็บระบุถึงการเติบโตในปี 2026",
        textEn: "Web research reports growth in 2026.",
        sources: [{ url: WEB_URL, label: "Metformin market news", kind: "web" }],
      },
    ],
    nextActions: [
      {
        text: "ตรวจสอบสถานะสิทธิบัตรก่อนวางแผนเปิดตัว",
        textEn: "Check patent status before planning a launch.",
        sources: [{ url: "https://api.fda.gov/drug/orangebook.json?search=metformin", label: "openFDA Orange Book", kind: "official" }],
      },
    ],
  };
}

describe("monitor watchlist limits, duplicates and expiry", () => {
  beforeEach(() => {
    resetWorkerStateForTests();
    clearCache();
    mockRxNav();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("enforces active cap, per-IP daily adds, duplicate return, weekly weekday and TTL", async () => {
    const kv = new MemoryKV();
    const env = envWith(kv, { MONITOR_MAX_ACTIVE: "2", MONITOR_ADD_PER_IP_PER_DAY: "2", MONITOR_TTL_DAYS: "30" });

    const first = await addWatchItem(env, kv, {
      ingredient: "Metformin",
      frequency: "daily",
      weekday: null,
      ip: "203.0.113.1",
      now: NOW,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.data.item.id).toBe("metformin");
    expect(first.data.item.rxcui).toBe("6809");
    expect(first.data.item.weekday).toBeNull();
    expect(first.data.item.expiresAt).toBe("2027-01-20T23:00:00.000Z");

    // Duplicate (case-insensitive, same RxCUI) returns existing and refreshes expiry.
    const later = new Date("2026-12-25T23:00:00.000Z");
    const duplicate = await addWatchItem(env, kv, {
      ingredient: "metformin",
      frequency: "weekly",
      weekday: 3,
      ip: "203.0.113.1",
      now: later,
    });
    expect(duplicate.ok).toBe(true);
    if (!duplicate.ok) return;
    expect(duplicate.data.existing).toBe(true);
    expect(duplicate.data.item.id).toBe("metformin");
    expect(duplicate.data.item.frequency).toBe("weekly");
    expect(duplicate.data.item.weekday).toBe(3);
    expect(duplicate.data.item.expiresAt).toBe("2027-01-24T23:00:00.000Z");
    expect(duplicate.data.limits.activeCount).toBe(1);
    expect(duplicate.data.limits.addedToday).toBe(0);

    const second = await addWatchItem(env, kv, {
      ingredient: "apixaban",
      frequency: "weekly",
      weekday: 1,
      ip: "203.0.113.1",
      now: NOW,
    });
    expect(second.ok).toBe(true);

    // Third distinct item: full list limit before add limit.
    const third = await addWatchItem(env, kv, {
      ingredient: "semaglutide",
      frequency: "daily",
      weekday: null,
      ip: "203.0.113.2",
      now: NOW,
    });
    expect(third.ok).toBe(false);
    if (third.ok) return;
    expect(third.status).toBe(429);
    expect(third.errorCode).toBe("WATCHLIST_FULL");

    // Remove active count pressure: expiry frees a slot; per-IP add limit still applies to IP 1.
    const future = new Date("2027-02-01T00:00:00.000Z");
    const activeNow = await listWatchItems(kv, future);
    expect(activeNow).toHaveLength(0);

    const replenished = await addWatchItem(env, kv, {
      ingredient: "semaglutide",
      frequency: "daily",
      weekday: null,
      ip: "203.0.113.1",
      now: future,
    });
    expect(replenished.ok).toBe(true);
    const again = await addWatchItem(env, kv, {
      ingredient: "apixaban",
      frequency: "daily",
      weekday: null,
      ip: "203.0.113.1",
      now: future,
    });
    expect(again.ok).toBe(true);
    // Same day same IP: add limit is 2 (new Date -> counter reset).
    const limited = await addWatchItem(env, kv, {
      ingredient: "semaglutide",
      frequency: "daily",
      weekday: null,
      ip: "203.0.113.1",
      now: future,
    });
    expect(limited.ok).toBe(true);
    expect(limited.ok && limited.data.existing).toBe(true);

    // Validation errors.
    const badFreq = await addWatchItem(env, kv, { ingredient: "metformin", frequency: "monthly", weekday: null, ip: "x", now: NOW });
    expect(badFreq.ok).toBe(false);
    expect(!badFreq.ok && badFreq.errorCode).toBe("INVALID_FREQUENCY");
    const badWeekday = await addWatchItem(env, kv, { ingredient: "metformin", frequency: "weekly", weekday: 9, ip: "x", now: NOW });
    expect(!badWeekday.ok && badWeekday.errorCode).toBe("INVALID_WEEKDAY");
    const missingWeekday = await addWatchItem(env, kv, { ingredient: "metformin", frequency: "weekly", weekday: null, ip: "x", now: NOW });
    expect(!missingWeekday.ok && missingWeekday.errorCode).toBe("INVALID_WEEKDAY");
  });

  it("enforces the per-IP daily add limit separately from the total cap", async () => {
    const kv = new MemoryKV();
    const env = envWith(kv, { MONITOR_MAX_ACTIVE: "10", MONITOR_ADD_PER_IP_PER_DAY: "1" });
    const first = await addWatchItem(env, kv, { ingredient: "metformin", frequency: "daily", weekday: null, ip: "198.51.100.7", now: NOW });
    expect(first.ok).toBe(true);
    const second = await addWatchItem(env, kv, { ingredient: "apixaban", frequency: "daily", weekday: null, ip: "198.51.100.7", now: NOW });
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.errorCode).toBe("ADD_LIMIT_REACHED");
    const otherIp = await addWatchItem(env, kv, { ingredient: "apixaban", frequency: "daily", weekday: null, ip: "198.51.100.8", now: NOW });
    expect(otherIp.ok).toBe(true);
  });

  it("expires items after TTL and treats expired items as inactive", async () => {
    const kv = new MemoryKV();
    const env = envWith(kv, { MONITOR_TTL_DAYS: "5" });
    const added = await addWatchItem(env, kv, { ingredient: "metformin", frequency: "daily", weekday: null, ip: "1.1.1.1", now: NOW });
    expect(added.ok).toBe(true);
    expect(await listWatchItems(kv, new Date("2026-12-26T22:59:59.000Z"))).toHaveLength(1);
    expect(await listWatchItems(kv, new Date("2026-12-26T23:00:01.000Z"))).toHaveLength(0);
  });

  it("reads limits with defaults and env overrides", () => {
    expect(readLimits({})).toEqual({ maxActive: 10, addPerIpPerDay: 2, maxLlmCallsPerDay: 60, ttlDays: 30 });
    expect(readLimits({ MONITOR_MAX_ACTIVE: "3", MONITOR_ADD_PER_IP_PER_DAY: "1", MONITOR_MAX_LLM_CALLS_PER_DAY: "5", MONITOR_TTL_DAYS: "7" })).toEqual({
      maxActive: 3,
      addPerIpPerDay: 1,
      maxLlmCallsPerDay: 5,
      ttlDays: 7,
    });
  });
});

describe("monitor schedule selection", () => {
  function item(overrides: Partial<WatchItem>): WatchItem {
    return {
      id: "w",
      ingredient: "metformin",
      rxcui: "6809",
      frequency: "daily",
      weekday: null,
      createdAt: NOW.toISOString(),
      expiresAt: "2027-01-20T23:00:00.000Z",
      lastRunAt: null,
      lastReportDate: null,
      ...overrides,
    };
  }

  it("selects daily items every day and weekly items only on their weekday", () => {
    // This UTC Monday cron slot is Tuesday at 06:00 in Bangkok.
    const items = [
      item({ id: "daily" }),
      item({ id: "monday", frequency: "weekly", weekday: 1 }),
      item({ id: "tuesday", frequency: "weekly", weekday: 2 }),
      item({ id: "done", lastReportDate: "2026-12-22" }),
      item({ id: "expired", expiresAt: "2026-12-20T00:00:00.000Z" }),
    ];
    expect(selectDueItems(items, NOW).map((entry) => entry.id)).toEqual(["daily", "tuesday"]);
    expect(selectDueItems(items, new Date("2026-12-22T23:00:00.000Z")).map((entry) => entry.id)).toEqual(["daily", "done"]);
    expect(selectDueItems(items, new Date("2026-12-21T22:59:59.999Z"))).toEqual([]);
  });

  it("computes the next 06:00 Bangkok run for daily and weekly watches", () => {
    expect(nextRunAt({ frequency: "daily", weekday: null }, new Date("2026-12-21T10:00:00.000Z"))).toBe("2026-12-21T23:00:00.000Z");
    expect(nextRunAt({ frequency: "daily", weekday: null }, NOW)).toBe("2026-12-22T23:00:00.000Z");
    // Tuesday 06:00 has passed; Wednesday 06:00 is Tuesday 23:00 UTC.
    expect(nextRunAt({ frequency: "weekly", weekday: 3 }, NOW)).toBe("2026-12-22T23:00:00.000Z");
    expect(nextRunAt({ frequency: "weekly", weekday: 1 }, new Date("2026-12-21T10:00:00.000Z"))).toBe("2026-12-27T23:00:00.000Z");
    expect(nextRunAt({ frequency: "weekly", weekday: 5 }, new Date("2026-12-31T22:59:00.000Z"))).toBe("2026-12-31T23:00:00.000Z");
  });
});

describe("monitor deterministic diff", () => {
  it("detects new patents, exclusivities, ANDA approvals, trials, NHS change and e-GP awards", () => {
    const previous = richSnapshot();
    previous.orangeBook!.patents = previous.orangeBook!.patents.filter((patent) => patent.patentNumber === "US9000001");
    previous.orangeBook!.exclusivities = [];
    previous.orangeBook!.andaHolders = [];
    previous.trials!.studies = [
      { nctId: "NCT00000001", title: "Metformin trial one", status: "RECRUITING", sponsor: "University", startDate: "2026-01-01", completionDate: "2027-01-01" },
      { nctId: "NCT00000003", title: "Old trial", status: "RECRUITING", sponsor: "University", startDate: "2023-01-01", completionDate: "2024-01-01" },
    ];
    previous.nhs!.months = [{ period: "2026-09", total: 1250 }];
    previous.egp!.projects = [previous.egp!.projects[0]];
    previous.fetchedAt = "2026-11-21T23:00:00.000Z";

    const current = richSnapshot();
    current.trials!.studies.push({ ...previous.trials!.studies[1], status: "TERMINATED" });
    current.trials!.studies[0].status = "UNKNOWN";
    const diff = computeDiff(previous, current, NOW);

    expect(diff.hasPrevious).toBe(true);
    expect(diff.previousFetchedAt).toBe("2026-11-21T23:00:00.000Z");
    expect(diff.newPatents).toEqual([{ patentNumber: "US9000002", expirationDate: "2035-01-01" }]);
    expect(diff.newExclusivities).toEqual([{ code: "NCE", expirationDate: "2028-03-01" }]);
    expect(diff.newAndaApprovals).toEqual([{ application: "ANDA 211111", sponsorName: "Generic Co", approvalDate: "2026-11-02" }]);
    expect(diff.expiringWithin24Months).toEqual([
      { kind: "patent", label: "US9000001", expirationDate: "2027-06-15", monthsLeft: 6 },
      { kind: "exclusivity", label: "NCE", expirationDate: "2028-03-01", monthsLeft: 15 },
    ]);
    expect(diff.newTrials.map((trial) => trial.nctId)).toEqual(["NCT00000002"]);
    expect(diff.closedTrials).toEqual([
      { nctId: "NCT00000003", title: "Old trial", previousStatus: "RECRUITING", status: "TERMINATED" },
    ]);
    expect(diff.nhsVolumeChange).toEqual({
      latestPeriod: "2026-10",
      previousPeriod: "2026-09",
      latestTotal: 1250,
      previousTotal: 1000,
      changePct: 25,
    });
    expect(diff.newEgpAwards.map((award) => award.projectId)).toEqual(["P-2"]);
    expect(diff.thaiPrice).toHaveLength(1);
  });

  it("does not call existing records new on the first snapshot", () => {
    const current = richSnapshot();
    const diff = computeDiff(null, current, NOW);
    expect(diff.hasPrevious).toBe(false);
    expect(diff.newPatents).toEqual([]);
    expect(diff.newExclusivities).toEqual([]);
    expect(diff.newAndaApprovals).toEqual([]);
    expect(diff.newTrials).toEqual([]);
    expect(diff.closedTrials).toEqual([]);
    expect(diff.newEgpAwards).toEqual([]);
    expect(diff.expiringWithin24Months).toHaveLength(2);
    expect(diff.nhsVolumeChange?.changePct).toBe(25);
  });

  it("flags a new contract under an existing e-GP project", () => {
    const previous = richSnapshot();
    const current = richSnapshot();
    current.egp!.projects[0].contractNos = ["C-1", "C-9"];
    const diff = computeDiff(previous, current, NOW);
    expect(diff.newEgpAwards).toHaveLength(1);
    expect(diff.newEgpAwards[0].newContractNos).toEqual(["C-9"]);
  });
});

describe("monitor validator", () => {
  it("extracts Arabic and Thai digits as numbers", () => {
    expect(extractNumbers("เพิ่มขึ้น 25% และ ๑,๒๕๐ รายการ")).toEqual([25, 1250]);
  });

  it("keeps valid items and drops invented numbers and sourceless or unknown-source items", () => {
    const snapshot = richSnapshot();
    const diff: SnapshotDiff = computeDiff(null, snapshot, NOW);
    const raw = parseWriterJson(
      "```json\n" +
        JSON.stringify({
          marketTrend: [
            validWriterOutput().marketTrend[0],
            {
              text: "คาดการณ์ยอดขาย 999 ล้านบาท",
              textEn: "Forecast sales of 999 million baht.",
              sources: [{ url: "https://api.fda.gov/drug/orangebook.json?search=metformin", label: "openFDA Orange Book", kind: "official" }],
            },
            { text: "ไม่มีแหล่งที่มา", textEn: "No source item.", sources: [] },
            {
              text: "อ้างแหล่งที่มาเว็บปลอม",
              textEn: "Claims a fake web source.",
              sources: [{ url: "https://fake.example.test/x", label: "Fake", kind: "web" }],
            },
            {
              text: "อ้างแหล่ง official ที่ไม่ได้มาจาก snapshot",
              textEn: "Claims an official source not in the snapshot.",
              sources: [{ url: "https://evil.example.test/official", label: "Fake", kind: "official" }],
            },
          ],
          patentTrend: validWriterOutput().patentTrend,
          summary: [
            { text: "ข้อมูลสรุปจากเว็บ", textEn: "Summary from web.", sources: [{ url: WEB_URL, label: "News", kind: "web" }] },
            { text: "มีลิงก์", textEn: "See https://fake.example.test/x", sources: [{ url: WEB_URL, label: "News", kind: "web" }] },
            { text: "javascript link", textEn: "Bad scheme", sources: [{ url: "javascript:alert(1)", label: "Bad", kind: "web" }] },
          ],
          nextActions: validWriterOutput().nextActions,
        }) +
        "\n```",
      );
    const result = validateWriterOutput(raw, {
      snapshot,
      diff,
      researchText: "Metformin market grew 25 percent in 2026 in Thailand.",
      researchSourceUrls: [WEB_URL],
    });
    expect(result.sections.marketTrend).toHaveLength(1);
    expect(result.sections.patentTrend).toHaveLength(1);
    expect(result.sections.summary).toHaveLength(1);
    expect(result.sections.nextActions).toHaveLength(1);
    expect(result.droppedCount).toBe(6);
    expect(result.droppedReasons).toContain("inline_source_url");
    expect(result.droppedReasons).toContain("number_not_in_context");
    expect(result.droppedReasons).toContain("no_sources");
    expect(result.droppedReasons).toContain("unknown_web_source");
    expect(result.droppedReasons).toContain("unknown_official_source");
    expect(result.droppedReasons).toContain("bad_source_url");
  });
});

describe("monitor pipeline, call cap and secret safety", () => {
  const officialUrl = "https://api.fda.gov/drug/orangebook.json?search=metformin";

  beforeEach(() => {
    resetWorkerStateForTests();
    clearCache();
    mockRxNav();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function envFor(kv: MemoryKV, extra: Partial<WorkerEnv> = {}): WorkerEnv {
    return envWith(kv, { ADMIN_TOKEN: "admin-secret-value", OPENAI_API_KEY: "sk-test-secret-key", MONITOR_MAX_USD_TOTAL: "10", ...extra });
  }

  it("runs snapshot, diff, research and writer steps and stores the report", async () => {
    const kv = new MemoryKV();
    const env = envFor(kv);
    const watch = await addWatchItem(env, kv, { ingredient: "metformin", frequency: "daily", weekday: null, ip: "ip", now: NOW });
    expect(watch.ok).toBe(true);
    if (!watch.ok) return;

    const research = fakeResearch();
    const writerCalls = { count: 0 };
    const writer = fakeWriter(validWriterOutput(officialUrl), writerCalls);
    const deps: RunDeps = {
      fetchSnapshot: async (query, _env, now) => richSnapshot(now),
      researchProvider: mockConfiguredProvider(research.provider),
      writerProvider: mockConfiguredProvider(writer),
    };
    const outcome = await runMonitorItem(env, kv, watch.data.item, NOW, deps);
    expect(outcome.report.skipped).toBe(false);
    expect(outcome.report.date).toBe("2026-12-22");
    expect(outcome.report.callCount).toBe(2);
    expect(outcome.report.droppedCount).toBe(0);
    expect(outcome.report.providers).toEqual({
      research: { provider: "openrouter", model: METERED_MODEL },
      writer: { provider: "typhoon", model: "writer-model" },
    });
    expect(outcome.report.sections.marketTrend).toHaveLength(1);
    expect(outcome.report.diff.hasPrevious).toBe(false);
    expect(research.calls.count).toBe(1);
    expect(writerCalls.count).toBe(1);

    // Recording a run must preserve the expiry set by the last user addition.
    const stored = await kvGetJson<MonitorReport>(kv, KEY.report("metformin", "2026-12-22"));
    expect(stored?.callCount).toBe(2);
    const history = await listReports(kv, "metformin");
    expect(history.map((entry) => entry.date)).toEqual(["2026-12-22"]);
    const savedItem = await getWatchItem(kv, "metformin");
    expect(savedItem?.lastReportDate).toBe("2026-12-22");
    expect(savedItem?.expiresAt).toBe("2027-01-20T23:00:00.000Z");

    const replay = await runMonitorItem(env, kv, watch.data.item, NOW, deps);
    expect(replay.report).toEqual(outcome.report);
    expect(research.calls.count).toBe(1);
    expect(writerCalls.count).toBe(1);

    // Next day diff sees the stored snapshot as previous.
    const nextDay = new Date("2026-12-22T23:00:00.000Z");
    const outcome2 = await runMonitorItem(env, kv, savedItem as WatchItem, nextDay, deps);
    expect(outcome2.report.diff.hasPrevious).toBe(true);
    expect(outcome2.report.callCount).toBe(2);
    expect(outcome2.item.expiresAt).toBe(watch.data.item.expiresAt);
    expect((await kvGetJson<WatchItem>(kv, KEY.watch("metformin")))?.expiresAt).toBe(watch.data.item.expiresAt);

    // No secret may appear in KV values or the report.
    for (const value of kv.store.values()) {
      expect(value).not.toContain("sk-test-secret-key");
      expect(value).not.toContain("admin-secret-value");
    }
  });

  it("skips and records when the daily LLM call cap would be exceeded", async () => {
    const kv = new MemoryKV();
    const env = envFor(kv, { MONITOR_MAX_LLM_CALLS_PER_DAY: "1" });
    const item: WatchItem = {
      id: "metformin",
      ingredient: "metformin",
      rxcui: "6809",
      frequency: "daily",
      weekday: null,
      createdAt: NOW.toISOString(),
      expiresAt: "2027-01-20T23:00:00.000Z",
      lastRunAt: null,
      lastReportDate: null,
    };
    const research = fakeResearch();
    const writerCalls = { count: 0 };
    const snapshotCalls = { count: 0 };
    const outcome = await runMonitorItem(env, kv, item, NOW, {
      fetchSnapshot: async () => {
        snapshotCalls.count += 1;
        return richSnapshot();
      },
      researchProvider: mockConfiguredProvider(research.provider),
      writerProvider: mockConfiguredProvider(fakeWriter(validWriterOutput(), writerCalls)),
    });
    expect(outcome.report.skipped).toBe(true);
    expect(outcome.report.skipReason).toBe("llm_call_cap_reached");
    expect(outcome.report.callCount).toBe(0);
    expect(research.calls.count).toBe(0);
    expect(writerCalls.count).toBe(0);
    expect(snapshotCalls.count).toBe(0);
    expect(await kvGetJson<MonitorReport>(kv, KEY.report("metformin", "2026-12-22"))).not.toBeNull();
  });

  it("blocks providers when the ledger is missing or broken or the price is unknown", async () => {
    const kv = new MemoryKV();
    const env = envFor(kv);
    const input = { ingredient: "metformin", frequency: "daily", weekday: null, ip: "ip", now: NOW };
    const added = await addWatchItem(env, kv, input);
    if (!added.ok) throw new Error(added.message);
    const research = fakeResearch();
    const deps = {
      fetchSnapshot: async () => richSnapshot(),
      researchProvider: mockConfiguredProvider(research.provider),
      writerProvider: mockConfiguredProvider(fakeWriter(validWriterOutput())),
    };
    const noLedger = { ...env, MONITOR_LEDGER: undefined };
    expect((await runMonitorItem(noLedger, kv, added.data.item, NOW, deps)).report.skipReason).toBe("ledger_unavailable");
    expect(await addWatchItem(noLedger, kv, input)).toMatchObject({ ok: false, status: 503 });
    const broken = { ...env, MONITOR_LEDGER: {
      idFromName: () => ({}), get: () => ({ fetch: async () => { throw new Error("unavailable"); } }),
    } };
    expect((await runMonitorItem(broken, kv, added.data.item, NOW, deps)).report.skipReason).toBe("ledger_unavailable");
    const unknown = await runMonitorItem(env, kv, added.data.item, NOW, {
      ...deps, researchProvider: mockConfiguredProvider({ ...research.provider, model: "unknown" }),
    });
    expect(unknown.report.skipReason).toBe("unknown_cost_estimate");
    expect(research.calls.count).toBe(0);
  });

  it("keeps the estimate when usage.cost is absent and charges zero USD for Typhoon", async () => {
    const kv = new MemoryKV();
    const estimate = openRouterEstimate(METERED_MODEL, true)!;
    const env = envFor(kv, { MONITOR_MAX_USD_TOTAL: (estimate / 1e9).toFixed(9) });
    const added = await addWatchItem(env, kv, { ingredient: "metformin", frequency: "daily", weekday: null, ip: "ip", now: NOW });
    if (!added.ok) throw new Error(added.message);
    const research = fakeResearch();
    const writerCalls = { count: 0 };
    const deps = {
      fetchSnapshot: async () => richSnapshot(),
      researchProvider: mockConfiguredProvider(research.provider),
      writerProvider: mockConfiguredProvider(fakeWriter(validWriterOutput(), writerCalls)),
    };
    expect((await runMonitorItem(env, kv, added.data.item, NOW, deps)).report.callCount).toBe(2);
    const later = await runMonitorItem(env, kv, { ...added.data.item, id: "other" }, new Date(+NOW + 86400000), deps);
    expect(later.report.skipReason).toBe("usd_cap_reached");
    expect(research.calls.count).toBe(1);
    expect(writerCalls.count).toBe(1);
  });

  it("preserves a renewal made while a report is running", async () => {
    const kv = new MemoryKV();
    const env = envFor(kv);
    const input = { ingredient: "metformin", frequency: "daily", weekday: null, ip: "ip", now: NOW };
    const added = await addWatchItem(env, kv, input);
    if (!added.ok) throw new Error(added.message);
    await runMonitorItem(env, kv, added.data.item, NOW, {
      fetchSnapshot: async () => {
        const renewed = await addWatchItem(env, kv, { ...input, now: new Date(+NOW + 3600000), frequency: "weekly", weekday: 1 });
        expect(renewed).toMatchObject({ ok: true, data: { existing: true } });
        return richSnapshot();
      },
      researchProvider: mockConfiguredProvider(fakeResearch().provider),
      writerProvider: mockConfiguredProvider(fakeWriter(validWriterOutput())),
    });
    expect(await getWatchItem(kv, added.data.item.id)).toMatchObject({
      expiresAt: new Date(Date.parse(added.data.item.expiresAt) + 3600000).toISOString(),
      frequency: "weekly", weekday: 1, lastReportDate: "2026-12-22",
    });
  });

  it("does not dispatch the writer after the reservation's Bangkok date ends", async () => {
    const kv = new MemoryKV();
    const env = envFor(kv);
    const added = await addWatchItem(env, kv, { ingredient: "metformin", frequency: "daily", weekday: null, ip: "ip", now: NOW });
    if (!added.ok) throw new Error(added.message);
    const before = new Date("2026-12-22T16:59:59.999Z");
    let clock = before;
    const writerCalls = { count: 0 };
    const research: LlmProvider = {
      ...fakeResearch().provider,
      async research() {
        clock = new Date("2026-12-22T17:00:00.000Z");
        return { text: "", sources: [] };
      },
    };
    const outcome = await runMonitorItem(env, kv, added.data.item, before, {
      clock: () => clock,
      fetchSnapshot: async () => richSnapshot(),
      researchProvider: mockConfiguredProvider(research),
      writerProvider: mockConfiguredProvider(fakeWriter(validWriterOutput(), writerCalls)),
    });
    expect(outcome.report).toMatchObject({ skipReason: "reservation_date_changed", callCount: 1 });
    expect(writerCalls.count).toBe(0);
  });

  it("holds the booked budget through a failed call and resets it at Bangkok midnight", async () => {
    const kv = new MemoryKV();
    const env = envFor(kv, { MONITOR_MAX_LLM_CALLS_PER_DAY: "2" });
    const added = await addWatchItem(env, kv, { ingredient: "metformin", frequency: "daily", weekday: null, ip: "a", now: NOW });
    if (!added.ok) throw new Error(added.message);
    const item = added.data.item;
    const failingResearch = fakeResearch().provider;
    failingResearch.research = async () => { throw new Error("upstream failed"); };
    const deps = {
      fetchSnapshot: async () => richSnapshot(),
      researchProvider: mockConfiguredProvider(failingResearch),
      writerProvider: mockConfiguredProvider(fakeWriter(validWriterOutput())),
    };
    const beforeMidnight = new Date("2026-12-22T16:59:59.999Z");
    const first = await runMonitorItem(env, kv, item, beforeMidnight, deps);
    expect(first.report.callCount).toBe(1);
    expect(first.report.date).toBe("2026-12-22");

    const other = { ...item, id: "apixaban" };
    const capped = await runMonitorItem(env, kv, other, beforeMidnight, deps);
    expect(capped.report.skipReason).toBe("llm_call_cap_reached");

    const atMidnight = new Date("2026-12-22T17:00:00.000Z");
    const reset = await runMonitorItem(env, kv, other, atMidnight, deps);
    expect(reset.report.callCount).toBe(1);
    expect(reset.report.date).toBe("2026-12-23");
    expect(readLimits({ MONITOR_MAX_LLM_CALLS_PER_DAY: "0" }).maxLlmCallsPerDay).toBe(0);
  });

  it("counts dropped items from writer output and never leaks a key in errors", async () => {
    const kv = new MemoryKV();
    const env = envFor(kv, { OPENAI_API_KEY: "sk-very-secret-key" });
    const item: WatchItem = {
      id: "metformin",
      ingredient: "metformin",
      rxcui: "6809",
      frequency: "daily",
      weekday: null,
      createdAt: NOW.toISOString(),
      expiresAt: "2027-01-20T23:00:00.000Z",
      lastRunAt: null,
      lastReportDate: null,
    };
    const output = validWriterOutput();
    output.marketTrend[0].textEn += " sk-very-secret-key";
    output.marketTrend[0].sources[0].label = "sk-very-secret-key";
    output.marketTrend.push({
      text: "ตัวเลขกุขึ้น 4321",
      textEn: "Invented number 4321.",
      sources: [{ url: officialUrl, label: "openFDA Orange Book", kind: "official" }],
    });
    const outcome = await runMonitorItem(env, kv, item, NOW, {
      fetchSnapshot: async () => richSnapshot(),
      researchProvider: mockConfiguredProvider(fakeResearch().provider),
      writerProvider: mockConfiguredProvider(fakeWriter(output)),
    });
    expect(outcome.report.droppedCount).toBe(1);
    expect(outcome.report.sections.marketTrend).toHaveLength(1);
    expect(outcome.report.sections.marketTrend[0].sources[0].label).toBe("[redacted]");
    expect(outcome.report.sections.marketTrend[0].textEn).toContain("[redacted]");

    // Upstream failure message must not include the configured key.
    const calls = { count: 0 };
    const failing: LlmProvider = {
      id: "typhoon",
      model: "m",
      supportsResearch: true,
      async complete() {
        calls.count += 1;
        throw new LlmError("openai", "LLM_AUTH_FAILED", "openai rejected the configured key");
      },
      async research() {
        return { text: "text", sources: [] };
      },
    };
    const item2: WatchItem = { ...item, id: "apixaban", ingredient: "apixaban" };
    const failed = await runMonitorItem(env, kv, item2, NOW, {
      fetchSnapshot: async () => ({ ...richSnapshot(), query: "apixaban" }),
      researchProvider: mockConfiguredProvider(fakeResearch().provider),
      writerProvider: mockConfiguredProvider(failing),
    });
    expect(failed.report.skipped).toBe(true);
    expect(failed.report.skipReason).toBe("writer_failed:LLM_AUTH_FAILED");
    expect(JSON.stringify(failed.report)).not.toContain("sk-very-secret-key");
    for (const value of kv.store.values()) expect(value).not.toContain("sk-very-secret-key");
  });

  it("skips when provider configuration is missing without calling a provider", async () => {
    const kv = new MemoryKV();
    const env = envWith(kv, { REPORT_RESEARCH_PROVIDER: "typhoon", REPORT_RESEARCH_MODEL: "m", TYPHOON_API_KEY: "k", REPORT_WRITER_PROVIDER: "typhoon", REPORT_WRITER_MODEL: "m" });
    const item: WatchItem = {
      id: "metformin",
      ingredient: "metformin",
      rxcui: "6809",
      frequency: "daily",
      weekday: null,
      createdAt: NOW.toISOString(),
      expiresAt: "2027-01-20T23:00:00.000Z",
      lastRunAt: null,
      lastReportDate: null,
    };
    const outcome = await runMonitorItem(env, kv, item, NOW, { fetchSnapshot: async () => richSnapshot() });
    expect(outcome.report.skipped).toBe(true);
    expect(outcome.report.skipReason).toBe("llm_no_web_search");
  });

  it("scheduled run processes only due items", async () => {
    const kv = new MemoryKV();
    const env = envFor(kv);
    // The cron slot is Tuesday in Bangkok.
    const daily = await addWatchItem(env, kv, { ingredient: "metformin", frequency: "daily", weekday: null, ip: "a", now: NOW });
    const tuesday = await addWatchItem(env, kv, { ingredient: "apixaban", frequency: "weekly", weekday: 2, ip: "b", now: NOW });
    await addWatchItem(env, kv, { ingredient: "semaglutide", frequency: "weekly", weekday: 1, ip: "c", now: NOW });
    expect(daily.ok && tuesday.ok).toBe(true);
    const summary = await runScheduledMonitor(env, NOW, {
      fetchSnapshot: async (_query, _env, now) => richSnapshot(now),
      researchProvider: mockConfiguredProvider(fakeResearch().provider),
      writerProvider: mockConfiguredProvider(fakeWriter(validWriterOutput())),
    });
    expect(summary.processed).toBe(2);
    expect(summary.reports.map((entry) => entry.id).sort()).toEqual(["apixaban", "metformin"]);
    expect(await runScheduledMonitor(env, NOW)).toMatchObject({ date: "2026-12-22", processed: 0 });
  });

  it("records a skipped scheduled report only once", async () => {
    const kv = new MemoryKV();
    const env = envWith(kv);
    await addWatchItem(env, kv, { ingredient: "metformin", frequency: "daily", weekday: null, ip: "a", now: NOW });
    expect(await runScheduledMonitor(env, NOW)).toMatchObject({ processed: 1, skipped: 1 });
    expect(await runScheduledMonitor(env, NOW)).toMatchObject({ processed: 0 });
  });

  it("default export scheduled() delegates to the monitor", async () => {
    const kv = new MemoryKV();
    const env = envFor(kv);
    const pending: Promise<unknown>[] = [];
    const worker = (await import("../src/index")).default;
    await worker.scheduled({ scheduledTime: NOW.getTime() }, env, { waitUntil: (promise) => pending.push(promise) });
    expect(pending).toHaveLength(1);
    await Promise.all(pending);
    expect(await handleScheduled(env, NOW)).toEqual({ date: "2026-12-22", processed: 0, skipped: 0, reports: [] });
  });
});

describe("monitor HTTP routes reuse CORS, rate limit and admin guard", () => {
  beforeEach(() => {
    resetWorkerStateForTests();
    clearCache();
    mockRxNav();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function api(path: string, init: RequestInit = {}, env: WorkerEnv): Promise<Response> {
    return handleRequest(new Request(`https://api.example.test${path}`, init), env);
  }

  it("adds, lists and serves reports with the shared envelope and CORS allowlist", async () => {
    const kv = new MemoryKV();
    const env = envWith(kv);
    const created = await api(
      "/api/monitor/watch",
      {
        method: "POST",
        headers: { origin: "https://app.example.test", "content-type": "application/json", "cf-connecting-ip": "203.0.113.5" },
        body: JSON.stringify({ ingredient: "metformin", frequency: "weekly", weekday: 1 }),
      },
      env,
    );
    expect(created.status).toBe(200);
    expect(created.headers.get("access-control-allow-origin")).toBe("https://app.example.test");
    const createdBody = (await created.json()) as { data: { item: WatchItem; existing: boolean }; source: string; error?: string };
    expect(createdBody.source).toBe(MONITOR_SOURCE);
    expect(createdBody.error).toBeUndefined();
    expect(createdBody.data.item.id).toBe("metformin");
    expect(createdBody.data.existing).toBe(false);

    const listed = await api("/api/monitor/watch", {}, env);
    const listedBody = (await listed.json()) as { data: { items: Array<WatchItem & { nextRunAt: string }> } };
    expect(listedBody.data.items).toHaveLength(1);
    expect(listedBody.data.items[0].frequency).toBe("weekly");
    expect(listedBody.data.items[0].nextRunAt).toMatch(/^\d{4}-\d{2}-\d{2}T23:00:00\.000Z$/);
    expect(new Date(listedBody.data.items[0].nextRunAt).getUTCDay()).toBe(0);

    const missing = await api("/api/monitor/reports/metformin", {}, env);
    const missingBody = (await missing.json()) as { data: { latest: null; history: unknown[] } };
    expect(missingBody.data.latest).toBeNull();
    expect(missingBody.data.history).toEqual([]);

    const noReport = await api("/api/monitor/reports/metformin/2026-12-22", {}, env);
    expect(noReport.status).toBe(404);
    const noReportBody = (await noReport.json()) as { errorCode: string };
    expect(noReportBody.errorCode).toBe("REPORT_NOT_FOUND");

    // Seed a report directly and read it back through both report routes.
    const report: MonitorReport = {
      id: "metformin",
      ingredient: "metformin",
      date: "2026-12-22",
      generatedAt: NOW.toISOString(),
      providers: { research: { provider: "openai", model: "r" }, writer: { provider: "typhoon", model: "w" } },
      callCount: 2,
      droppedCount: 1,
      skipped: false,
      sections: { marketTrend: [], patentTrend: [], summary: [], nextActions: [] },
      diff: computeDiff(null, emptySnapshot(), NOW),
      snapshotFetchedAt: NOW.toISOString(),
      errors: [],
    };
    kv.store.set(KEY.report("metformin", "2026-12-22"), JSON.stringify(report));
    const one = await api("/api/monitor/reports/metformin/2026-12-22", {}, env);
    expect(one.status).toBe(200);
    expect(((await one.json()) as { data: MonitorReport }).data.date).toBe("2026-12-22");
    const latest = await api("/api/monitor/reports/metformin", {}, env);
    const latestBody = (await latest.json()) as { data: { latest: MonitorReport; history: Array<{ date: string }> } };
    expect(latestBody.data.latest.date).toBe("2026-12-22");
    expect(latestBody.data.history.map((entry) => entry.date)).toEqual(["2026-12-22"]);
  });

  it("rejects disallowed origins and answers preflight with POST allowed", async () => {
    const kv = new MemoryKV();
    const env = envWith(kv);
    const denied = await api("/api/monitor/watch", { headers: { origin: "https://evil.example.test" } }, env);
    expect(denied.status).toBe(403);
    expect(denied.headers.get("access-control-allow-origin")).toBeNull();
    const preflight = await api(
      "/api/monitor/watch",
      { method: "OPTIONS", headers: { origin: "https://app.example.test", "access-control-request-method": "POST" } },
      env,
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-methods")).toContain("POST");
  });

  it("guards manual run with ADMIN_TOKEN and records skipped when providers are unconfigured", async () => {
    const kv = new MemoryKV();
    const env = envWith(kv, { ADMIN_TOKEN: "admin-secret" });
    const item: WatchItem = {
      id: "metformin",
      ingredient: "metformin",
      rxcui: "6809",
      frequency: "daily",
      weekday: null,
      createdAt: NOW.toISOString(),
      expiresAt: "2027-01-20T23:00:00.000Z",
      lastRunAt: null,
      lastReportDate: null,
    };
    kv.store.set(KEY.watch("metformin"), JSON.stringify(item));
    const unauthorized = await api("/api/monitor/run/metformin", { method: "POST" }, env);
    expect(unauthorized.status).toBe(403);
    const wrong = await api("/api/monitor/run/metformin", { method: "POST", headers: { authorization: "Bearer nope" } }, env);
    expect(wrong.status).toBe(403);
    const allowed = await api("/api/monitor/run/metformin", { method: "POST", headers: { authorization: "Bearer admin-secret" } }, env);
    expect(allowed.status).toBe(200);
    const body = (await allowed.json()) as { data: { report: MonitorReport } };
    expect(body.data.report.skipped).toBe(true);
    expect(body.data.report.skipReason).toBe("llm_unknown_provider");
    for (const value of kv.store.values()) expect(value).not.toContain("admin-secret");

    const configuredKv = new MemoryKV();
    configuredKv.store.set(KEY.watch("metformin"), JSON.stringify(item));
    const configured = envWith(configuredKv, {
      ADMIN_TOKEN: "admin-secret",
      OPENAI_API_KEY: "mock-only-key",
      REPORT_RESEARCH_PROVIDER: "openai",
      REPORT_RESEARCH_MODEL: "mock-research",
      REPORT_WRITER_PROVIDER: "openai",
      REPORT_WRITER_MODEL: "mock-writer",
    });
    const blocked = await api("/api/monitor/run/metformin", { method: "POST" }, {
      ...configured, MONITOR_PAID_RUNS_ENABLED: "true",
    });
    expect(blocked.status).toBe(403);
    const disabled = await api("/api/monitor/run/metformin", {
      method: "POST", headers: { authorization: "Bearer admin-secret" },
    }, configured);
    expect((await disabled.json()).data.report.skipReason).toBe("paid_runs_disabled");
    expect(fetch).not.toHaveBeenCalled();

    const unconfigured = await api("/api/monitor/run/metformin", { method: "POST", headers: { authorization: "Bearer anything" } }, envWith(kv));
    expect(unconfigured.status).toBe(503);
    expect(((await unconfigured.json()) as { errorCode: string }).errorCode).toBe("ADMIN_NOT_CONFIGURED");
  });

  it("applies the per-IP rate limit to monitor routes and returns 405 for wrong methods", async () => {
    const kv = new MemoryKV();
    const env = envWith(kv, { RATE_LIMIT_MAX: "2", RATE_LIMIT_WINDOW_SECONDS: "60" });
    const headers = { "cf-connecting-ip": "198.51.100.20" };
    expect((await api("/api/monitor/watch", { headers }, env)).status).toBe(200);
    expect((await api("/api/monitor/watch", { headers }, env)).status).toBe(200);
    const limited = await api("/api/monitor/watch", { headers }, env);
    expect(limited.status).toBe(429);
    expect(((await limited.json()) as { errorCode: string }).errorCode).toBe("RATE_LIMITED");

    const other = { "cf-connecting-ip": "198.51.100.21" };
    const put = await api("/api/monitor/watch", { method: "PUT", headers: other }, env);
    expect(put.status).toBe(405);

    const direct = await handleMonitorRequest(new Request("https://api.example.test/api/monitor/watch"), envWith(kv), new URL("https://api.example.test/api/monitor/watch"), NOW);
    expect(direct.source).toBe(MONITOR_SOURCE);
  });
});

describe("writer view of a large snapshot", () => {
  const large: MonitorSnapshot = {
    fetchedAt: "2026-12-22T00:00:00.000Z",
    query: "metformin",
    orangeBook: {
      total: 465,
      rld: null,
      patents: Array.from({ length: 200 }, (_, index) => ({
        patentNumber: String(8_000_000 + Math.floor(index / 2)),
        expirationDate: index < 20 ? "2025-10-04" : `${2030 + (Math.floor(index / 2) % 9)}-01-01`,
        drugSubstance: false,
        drugProduct: true,
        useCodes: ["U-493"],
      })),
      exclusivities: [{ code: "NPP", expirationDate: null }, { code: "M-1", expirationDate: "2027-06-20" }],
      andaHolders: Array.from({ length: 200 }, (_, index) => ({
        application: `ANDA ${index}`,
        applicationNumber: String(index),
        sponsorName: `Sponsor ${index}`,
        approvalDate: index === 150 ? "2026-11-24" : "2010-01-01",
        strengths: ["500MG"],
      })),
      approvedAndaHolderCount: 74,
    },
    trials: {
      total: 3166,
      recruitingCount: 169,
      studies: Array.from({ length: 100 }, (_, index) => ({
        nctId: `NCT${index}`, title: "Title ".repeat(60), status: "RECRUITING", sponsor: null, startDate: "2020-01", completionDate: null,
      })),
    },
    nhs: { latestPeriod: "2026-10", isProvisional: true, months: [{ period: "2026-10", total: 2394274.3200000003 }], topVmps: [] },
    egp: null,
    thaiPrice: [{ id: "mp-1", nameEn: "Metformin", strength: "500 mg", dosageForm: "tab", unit: "1", priceThb: 0.4, match: "salt", rank: 1 }],
    officialSources: [{ url: "https://api.fda.gov/drug/orangebook.json", label: "openFDA" }],
    errors: [],
  };

  it("keeps NHS and Thai price data in the prompt as complete JSON", () => {
    expect(JSON.stringify(large).length).toBeGreaterThan(18_000);
    const prompt = writerUserPrompt("metformin", large, computeDiff(null, large, NOW), "", []);
    const line = prompt.split("\n").find((entry) => entry.startsWith('{"today"')) as string;
    const view = JSON.parse(line);
    expect(view.nhsEnglandHospitalUse.monthlyQuantity).toEqual([{ period: "2026-10", total: 2394274 }]);
    expect(view.thaiMedianPrices[0].priceThb).toBe(0.4);
    expect(view.clinicalTrials.recruitingCount).toBe(169);
  });

  it("gives whole NHS totals in the diff, as in the view", () => {
    const months = [{ period: "2026-09", total: 2347842.12 }, ...large.nhs!.months];
    expect(computeDiff(null, { ...large, nhs: { ...large.nhs!, months } }, NOW).nhsVolumeChange)
      .toMatchObject({ latestTotal: 2394274, previousTotal: 2347842, changePct: 1.98 });
  });

  it("lists each unexpired patent once and the newest approval first", () => {
    const book = writerView(large).orangeBook as Record<string, never[]>;
    expect(book.unexpiredPatentCount).toBe(90);
    expect(book.nextPatentExpiries).toHaveLength(12);
    expect(book.nextPatentExpiries[0]).toMatchObject({ expirationDate: "2030-01-01" });
    expect(book.nextExclusivityExpiries).toEqual([{ code: "M-1", expirationDate: "2027-06-20" }]);
    expect(book.latestAndaApprovals[0]).toMatchObject({ application: "ANDA 150" });
  });

  it("drops an item with a word in a foreign script", () => {
    const sources = [{ ...large.officialSources[0], kind: "official" }];
    const items = ["ตลาดที่成熟แล้ว", "ตลาดрынок", "ตลาด TNF-α"].map((text) => ({ text, textEn: "Market", sources }));
    const result = validateWriterOutput({ summary: items }, {
      snapshot: large, diff: computeDiff(large, large, NOW), researchText: "", researchSourceUrls: [],
    });
    expect(result.sections.summary.map((entry) => entry.text)).toEqual(["ตลาด TNF-α"]);
    expect(result.droppedReasons).toEqual(["foreign_script", "foreign_script"]);
  });

  it("drops a number the writer was never shown", () => {
    const item = (text: string) => ({ text, textEn: text, sources: [{ ...large.officialSources[0], kind: "official" }] });
    const result = validateWriterOutput({ patentTrend: [item("74"), item("465")] }, {
      snapshot: large, diff: { ...computeDiff(large, large, NOW) }, researchText: "", researchSourceUrls: [],
    });
    expect(result.sections.patentTrend.map((entry) => entry.text)).toEqual(["74"]);
  });
});
