import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { configureFetcher, resetFetcher } from "../../src/lib/live/fetcher";
import {
  buildScmdSql,
  detectScmdSchema,
  discoverMonths,
  extractScmdFieldIds,
  extractScmdRecords,
  fetchScmd,
  formatYearMonth,
  NHS_SOURCE,
  packageShowUrl,
  parseScmdResourceName,
  resourceFieldsUrl,
  SCMD_PACKAGES,
  scmdSqlUrl,
  sqlLikeTerm,
} from "../../src/lib/live/nhs";
import type { CkanPackageResource } from "../../src/lib/live/types";
import finalPackage from "./fixtures/nhs-package-finalised.json";
import provisionalPackage from "./fixtures/nhs-package-provisional.json";
import finalMetformin from "./fixtures/nhs-sql-final-metformin.json";
import provisionalMetformin from "./fixtures/nhs-sql-provisional-metformin.json";
import fieldsFinal from "./fixtures/nhs-fields-final.json";
import fieldsUnitDose from "./fixtures/nhs-fields-unitdose.json";
import fieldsProvisionalFinalLayout from "./fixtures/nhs-fields-provisional-final-layout.json";
import { ckanSqlBody, makeFetch, type Route } from "./test-utils";

const FINAL_202603 = "2359dce2-6c9a-4a49-9760-6a14dc3048a5";
const PROV_202604 = "7a9ee88e-21ed-40d2-bcb9-e7a8adc6be89";
const PROV_202609 = "ca695192-ff54-4f62-b16b-7834e63c16f4";
const PROV_202610 = "63507eea-2de9-4657-846a-cb5c22f9c5ad";

function scmdRoutes(overrides: Route[] = []): Route[] {
  return [
    ...overrides,
    { match: (url) => url.includes("package_show?id=finalised-"), body: finalPackage },
    { match: (url) => url.includes("package_show?id=secondary-care-"), body: provisionalPackage },
    {
      match: (url) => url.includes("datastore_search?") && url.includes(`resource_id=${FINAL_202603}`),
      body: fieldsFinal,
    },
    {
      match: (url) => url.includes("datastore_search?") && url.includes(`resource_id=${PROV_202604}`),
      body: fieldsProvisionalFinalLayout,
    },
    {
      match: (url) => url.includes("datastore_search?"),
      body: fieldsUnitDose,
    },
    {
      match: (url) => url.includes("datastore_search_sql") && url.includes(`resource_id=${FINAL_202603}`),
      body: finalMetformin,
    },
    {
      match: (url) => url.includes("datastore_search_sql") && url.includes(`resource_id=${PROV_202610}`),
      body: provisionalMetformin,
    },
    {
      match: (url) => url.includes("datastore_search_sql"),
      body: ckanSqlBody([]),
    },
  ];
}

describe("NHS SCMD adapter", () => {
  beforeEach(() => {
    resetFetcher();
    configureFetcher({ now: () => new Date("2026-12-20T10:00:00.000Z"), sleep: async () => {} });
  });

  afterEach(() => {
    resetFetcher();
  });

  it("returns latest provisional month, unit names and per-VMP monthly issues", async () => {
    const { fetchImpl } = makeFetch(scmdRoutes());
    configureFetcher({ fetchImpl });
    const envelope = await fetchScmd("metformin", { monthsBack: 2, concurrency: 2 });
    expect(envelope.error).toBeUndefined();
    expect(envelope.source).toBe(NHS_SOURCE);
    expect(envelope.url).toBe(packageShowUrl(SCMD_PACKAGES[0].id));
    expect(envelope.fetchedAt).toBe("2026-12-20T10:00:00.000Z");
    const data = envelope.data;
    expect(data).not.toBeNull();
    expect(data?.query).toBe("metformin");
    expect(data?.latestPeriod).toBe("2026-10");
    expect(data?.isProvisional).toBe(true);
    expect(data?.months).toEqual(["2026-09", "2026-10"]);
    expect(data?.provisionalMonths).toEqual(["2026-09", "2026-10"]);
    expect(data?.vmps).toHaveLength(12);
    const oralSolution = data?.vmps.find((vmp) => vmp.snomedCode === "10750111000001100");
    expect(oralSolution).toMatchObject({
      name: "Metformin 500mg/5ml oral solution sugar free",
      unitName: "ML",
      totalQuantity: 413706,
    });
    expect(oralSolution?.series).toEqual([{ period: "2026-10", value: 413706 }]);
    // 2 metadata + 2 field-layout lookups + 2 grouped SQL queries.
    expect(envelope.urls).toHaveLength(6);
    expect(envelope.urls?.at(-1)).toBe(scmdSqlUrl(PROV_202610, "unit-dose", "metformin"));
  });

  it("combines finalised months with provisional months and prefers final when both exist", async () => {
    const { calls, fetchImpl } = makeFetch(scmdRoutes());
    configureFetcher({ fetchImpl });
    const envelope = await fetchScmd("metformin", { monthsBack: 8, concurrency: 4 });
    expect(envelope.error).toBeUndefined();
    const data = envelope.data;
    expect(data?.months).toEqual([
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
    ]);
    expect(data?.provisionalMonths).toEqual([
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
    ]);
    expect(data?.latestPeriod).toBe("2026-10");
    expect(data?.isProvisional).toBe(true);
    const oralSolution = data?.vmps.find((vmp) => vmp.snomedCode === "10750111000001100");
    expect(oralSolution?.series).toEqual([
      { period: "2026-03", value: 357616 },
      { period: "2026-10", value: 413706 },
    ]);
    expect(oralSolution?.totalQuantity).toBe(357616 + 413706);
    // The finalised 2026-03 query uses the final layout column names.
    const finalSqlCall = calls.find(
      (url) => url.includes("datastore_search_sql") && url.includes(`resource_id=${FINAL_202603}`),
    );
    expect(finalSqlCall).toBeDefined();
    expect(decodeURIComponent(finalSqlCall ?? "")).toContain("TOTAL_QUANITY_IN_VMP_UNIT");
    expect(decodeURIComponent(finalSqlCall ?? "")).toContain("SUM(INDICATIVE_COST)");
    const provisionalSqlCall = calls.find(
      (url) => url.includes("datastore_search_sql") && url.includes(`resource_id=${PROV_202610}`),
    );
    expect(decodeURIComponent(provisionalSqlCall ?? "")).toContain("TOTAL_QUANTITY_IN_VMP_UNIT_DOSE_UNIT_OF_MEASURE");
    // Provisional 2026-04 uses the final column layout, unlike 2026-10.
    const provisionalFinalLayoutSql = calls.find(
      (url) => url.includes("datastore_search_sql") && url.includes(`resource_id=${PROV_202604}`),
    );
    expect(decodeURIComponent(provisionalFinalLayoutSql ?? "")).toContain("TOTAL_QUANITY_IN_VMP_UNIT");
    // 2 metadata + 8 field-layout + 8 grouped SQL calls.
    expect(calls).toHaveLength(18);
    expect(calls.filter((url) => url.includes("package_show"))).toHaveLength(2);
    expect(calls.filter((url) => url.includes("datastore_search?"))).toHaveLength(8);
    expect(calls.filter((url) => url.includes("datastore_search_sql"))).toHaveLength(8);
  });

  it("caches package metadata across ingredient queries", async () => {
    const { calls, fetchImpl } = makeFetch(scmdRoutes());
    configureFetcher({ fetchImpl });
    await fetchScmd("metformin", { monthsBack: 1, concurrency: 1 });
    await fetchScmd("apixaban", { monthsBack: 1, concurrency: 1 });
    expect(calls.filter((url) => url.includes("package_show"))).toHaveLength(2);
    expect(calls.filter((url) => url.includes("datastore_search?"))).toHaveLength(1);
    expect(calls.filter((url) => url.includes("datastore_search_sql"))).toHaveLength(2);
  });

  it("returns partial data plus an error when one monthly query fails", async () => {
    const routes = scmdRoutes([
      {
        match: (url) => url.includes("datastore_search_sql") && url.includes(`resource_id=${PROV_202609}`),
        status: 500,
        body: { error: "sql failed" },
      },
    ]);
    const { fetchImpl } = makeFetch(routes);
    configureFetcher({ fetchImpl });
    const envelope = await fetchScmd("metformin", { monthsBack: 2, concurrency: 2 });
    expect(envelope.error).toContain("1 of 2 SCMD month queries failed");
    expect(envelope.error).toContain("2026-09");
    expect(envelope.error).toContain("HTTP 500");
    expect(envelope.data?.months).toEqual(["2026-10"]);
    expect(envelope.data?.vmps).toHaveLength(12);
    expect(envelope.data?.latestPeriod).toBe("2026-10");
  });

  it("returns an error envelope when every monthly query fails", async () => {
    const routes = scmdRoutes([
      {
        match: (url) => url.includes("datastore_search_sql") && url.includes(`resource_id=${PROV_202610}`),
        status: 503,
        body: { error: "down" },
      },
    ]);
    const { fetchImpl } = makeFetch(routes);
    configureFetcher({ fetchImpl });
    const envelope = await fetchScmd("metformin", { monthsBack: 1, concurrency: 1 });
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(503);
    expect(envelope.error).toContain("All 1 SCMD month queries failed");
    expect(envelope.error).toContain("HTTP 503");
  });

  it("continues with the other edition when one package metadata request fails", async () => {
    const routes = scmdRoutes([
      { match: (url) => url.includes("package_show?id=finalised-"), status: 500, body: { error: "ckan down" } },
    ]);
    const { fetchImpl } = makeFetch(routes);
    configureFetcher({ fetchImpl });
    const envelope = await fetchScmd("metformin", { monthsBack: 1, concurrency: 1 });
    expect(envelope.data).not.toBeNull();
    expect(envelope.data?.latestPeriod).toBe("2026-10");
    expect(envelope.data?.isProvisional).toBe(true);
    expect(envelope.data?.vmps).toHaveLength(12);
    expect(envelope.status).toBeUndefined();
    expect(envelope.error).toContain("SCMD package metadata failed");
    expect(envelope.error).toContain("final: HTTP 500: ckan down");
    expect(envelope.error).not.toContain("month queries failed");
  });

  it("returns an error envelope when every package metadata request fails", async () => {
    const routes = scmdRoutes([
      { match: (url) => url.includes("package_show?id=finalised-"), status: 500, body: { error: "final down" } },
      { match: (url) => url.includes("package_show?id=secondary-care-"), status: 503, body: { error: "prov down" } },
    ]);
    const { fetchImpl } = makeFetch(routes);
    configureFetcher({ fetchImpl });
    const envelope = await fetchScmd("metformin", { monthsBack: 1 });
    expect(envelope.data).toBeNull();
    expect(envelope.error).toContain("SCMD package metadata failed");
    expect(envelope.error).toContain("final: HTTP 500");
    expect(envelope.error).toContain("provisional: HTTP 503");
    expect(envelope.status).toBe(500);
  });

  it("takes latestPeriod and isProvisional only from months whose query succeeded", async () => {
    const routes = scmdRoutes([
      {
        match: (url) => url.includes("datastore_search_sql") && url.includes(`resource_id=${PROV_202610}`),
        status: 503,
        body: { error: "latest down" },
      },
    ]);
    const { fetchImpl } = makeFetch(routes);
    configureFetcher({ fetchImpl });
    const envelope = await fetchScmd("metformin", { monthsBack: 2, concurrency: 2 });
    expect(envelope.error).toContain("2026-10: HTTP 503");
    expect(envelope.data?.months).toEqual(["2026-09"]);
    expect(envelope.data?.latestPeriod).toBe("2026-09");
    expect(envelope.data?.isProvisional).toBe(true);
    expect(envelope.data?.provisionalMonths).toEqual(["2026-09"]);
  });

  it("buckets rows by the row's YEAR_MONTH, not the resource period", async () => {
    const routes = scmdRoutes([
      {
        match: (url) => url.includes("datastore_search_sql") && url.includes(`resource_id=${PROV_202610}`),
        body: ckanSqlBody([
          {
            VMP_SNOMED_CODE: "99900011000001100",
            VMP_PRODUCT_NAME: "Test drug tablets",
            YEAR_MONTH: 202609,
            UNIT_NAME: "TABLET",
            QTY: 5,
          },
          {
            VMP_SNOMED_CODE: "99900011000001100",
            VMP_PRODUCT_NAME: "Test drug tablets",
            YEAR_MONTH: "202610",
            UNIT_NAME: "TABLET",
            QTY: 7,
          },
          {
            VMP_SNOMED_CODE: "99900011000001100",
            VMP_PRODUCT_NAME: "Test drug tablets",
            UNIT_NAME: "TABLET",
            QTY: 3,
          },
        ]),
      },
    ]);
    const { fetchImpl } = makeFetch(routes);
    configureFetcher({ fetchImpl });
    const envelope = await fetchScmd("metformin", { monthsBack: 1, concurrency: 1 });
    expect(envelope.error).toBeUndefined();
    expect(envelope.data?.vmps).toHaveLength(1);
    expect(envelope.data?.vmps[0].series).toEqual([
      { period: "2026-09", value: 5 },
      { period: "2026-10", value: 10 },
    ]);
    expect(envelope.data?.vmps[0].totalQuantity).toBe(15);
    expect(envelope.data?.latestPeriod).toBe("2026-10");
  });

  it("returns an empty VMP list (no error) when no VMP name matches", async () => {
    const routes = scmdRoutes([
      {
        match: (url) => url.includes("datastore_search_sql") && url.includes(`resource_id=${PROV_202610}`),
        body: ckanSqlBody([]),
      },
    ]);
    const { fetchImpl } = makeFetch(routes);
    configureFetcher({ fetchImpl });
    const envelope = await fetchScmd("unlikelyingredientname", { monthsBack: 1, concurrency: 1 });
    expect(envelope.error).toBeUndefined();
    expect(envelope.data?.latestPeriod).toBe("2026-10");
    expect(envelope.data?.isProvisional).toBe(true);
    expect(envelope.data?.vmps).toEqual([]);
  });

  it("rejects an empty ingredient without fetching", async () => {
    const { calls, fetchImpl } = makeFetch(scmdRoutes());
    configureFetcher({ fetchImpl });
    const envelope = await fetchScmd("   ");
    expect(calls).toHaveLength(0);
    expect(envelope.data).toBeNull();
    expect(envelope.error).toBe("Enter a drug name or ingredient");
  });
});

describe("NHS SCMD helpers", () => {
  it("parses SCMD resource names into YYYY-MM periods", () => {
    expect(parseScmdResourceName("SCMD_PROVISIONAL_202610")).toEqual({ period: "2026-10", yearMonth: 202610 });
    expect(parseScmdResourceName("scmd_final_202603")).toEqual({ period: "2026-03", yearMonth: 202603 });
    expect(parseScmdResourceName("SCMD_FINAL_202613")).toBeNull();
    expect(parseScmdResourceName("SCMD_201901")).toBeNull();
    expect(parseScmdResourceName("other")).toBeNull();
  });

  it("discovers active resources, ignores inactive/invalid ones and prefers final duplicates", () => {
    const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const resource = (name: string, n: number, active: boolean | string = true): CkanPackageResource => ({
      id: id(n),
      name,
      datastore_active: active,
    });
    const months = discoverMonths({
      final: [
        resource("SCMD_FINAL_202603", 1, "true"),
        resource("SCMD_FINAL_202602", 2, false),
        resource("SCMD_FINAL_202601", 3, true),
      ],
      provisional: [
        resource("SCMD_PROVISIONAL_202610", 4, "true"),
        resource("SCMD_PROVISIONAL_202603", 5, true),
        resource("SCMD_PROVISIONAL_202609", 6, false),
        { id: "not-a-uuid", name: "SCMD_PROVISIONAL_202608", datastore_active: true },
        resource("OTHER_202607", 7, true),
      ],
    });
    expect(months.map((month) => [month.period, month.edition, month.resourceId])).toEqual([
      ["2026-10", "provisional", id(4)],
      ["2026-03", "final", id(1)],
      ["2026-01", "final", id(3)],
    ]);
  });

  it("sanitises LIKE input and builds edition-specific SQL with backtick table", () => {
    expect(sqlLikeTerm("metformin'; DROP%_`x;y")).toBe("metformin'' DROP x y");
    const finalSql = buildScmdSql(FINAL_202603, "final", "metformin");
    expect(finalSql).toContain("FROM `2359dce2-6c9a-4a49-9760-6a14dc3048a5`");
    expect(finalSql).toContain("TOTAL_QUANITY_IN_VMP_UNIT");
    expect(finalSql).toContain("UNIT_OF_MEASURE_NAME");
    expect(finalSql).toContain("LIKE '%METFORMIN%'");
    const provSql = buildScmdSql(PROV_202610, "unit-dose", "apixaban");
    expect(provSql).toContain("TOTAL_QUANTITY_IN_VMP_UNIT_DOSE_UNIT_OF_MEASURE");
    expect(provSql).toContain("VMP_UNIT_DOSE_UNIT_OF_MEASURE_NAME");
  });

  it("formats YEAR_MONTH numbers and strings", () => {
    expect(formatYearMonth(202610)).toBe("2026-10");
    expect(formatYearMonth("202609")).toBe("2026-09");
    expect(formatYearMonth(202613)).toBeNull();
    expect(formatYearMonth("not-a-month")).toBeNull();
    expect(formatYearMonth(undefined)).toBeNull();
  });

  it("detects the resource column layout from datastore fields", () => {
    expect(detectScmdSchema(extractScmdFieldIds(fieldsFinal))).toBe("final");
    expect(detectScmdSchema(extractScmdFieldIds(fieldsProvisionalFinalLayout))).toBe("final");
    expect(detectScmdSchema(extractScmdFieldIds(fieldsUnitDose))).toBe("unit-dose");
    expect(detectScmdSchema(["YEAR_MONTH", "ODS_CODE"])).toBeNull();
    expect(extractScmdFieldIds({ success: true, result: { fields: [] } })).toEqual([]);
    expect(extractScmdFieldIds(null)).toEqual([]);
    expect(resourceFieldsUrl(FINAL_202603)).toContain("datastore_search?resource_id=");
    expect(resourceFieldsUrl(FINAL_202603)).toContain("limit=0");
  });

  it("extracts CKAN records from nested or flat result shapes", () => {
    const records = [{ VMP_SNOMED_CODE: "1", QTY: 2 }];
    expect(extractScmdRecords({ success: true, result: { result: { records } } })).toEqual(records);
    expect(extractScmdRecords({ success: true, result: { records } })).toEqual(records);
    expect(extractScmdRecords({ success: true, result: {} })).toEqual([]);
    expect(extractScmdRecords(null)).toEqual([]);
  });
});
