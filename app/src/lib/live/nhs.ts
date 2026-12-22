// NHS England Secondary Care Medicines Data (SCMD) via the NHSBSA CKAN datastore.
// The current provisional and finalised packages are read at runtime for their
// datastore-active monthly resource ids; no resource id is hard-coded.
//
// England monthly issue quantity for a VMP = sum over all provider rows with
// positive quantity and positive indicative cost (same source-row filter as the
// existing forecast packs). Matching VMPs are kept separate because their units
// differ (tablet, ml, ...).

import { fetchJson, localErrorEnvelope } from "./fetcher";

// The NHSBSA cache serves some copies that were stored without the CORS header (seen 21 and 22 Dec
// 2026), which the browser reports as a network error. A retry with an extra query parameter skips
// that cache; CKAN ignores the parameter.
const NHS_FETCH = { retries: 3, retryParam: "_" };
import type {
  CkanPackageResponse,
  CkanPackageResource,
  Envelope,
  ScmdData,
  ScmdPoint,
  ScmdVmp,
} from "./types";

const CKAN = "https://opendata.nhsbsa.net/api/3/action";
export const NHS_SOURCE = "NHS England SCMD (NHSBSA)";

export const SCMD_PACKAGES = [
  { edition: "final", id: "finalised-secondary-care-medicines-data-scmd-with-indicative-price" },
  { edition: "provisional", id: "secondary-care-medicines-data-indicative-price" },
] as const;

export type ScmdEdition = (typeof SCMD_PACKAGES)[number]["edition"];

/**
 * Monthly resources use two column layouts: the "final" layout
 * (`TOTAL_QUANITY_IN_VMP_UNIT`, `UNIT_OF_MEASURE_NAME`) and the "unit-dose"
 * layout (`TOTAL_QUANTITY_IN_VMP_UNIT_DOSE_UNIT_OF_MEASURE`,
 * `VMP_UNIT_DOSE_UNIT_OF_MEASURE_NAME`). The layout varies by resource, not
 * only by publication (e.g. provisional 2026-04/05 use the final layout), so it
 * is detected from each resource's datastore fields at runtime.
 */
export type ScmdSchemaKind = "final" | "unit-dose";

export interface DiscoveredMonth {
  period: string;
  yearMonth: number;
  resourceId: string;
  edition: ScmdEdition;
}

interface CkanDatastoreFieldsResponse {
  success?: boolean | string;
  result?: {
    fields?: Array<{ id?: unknown; type?: unknown }>;
  };
}

const FINAL_SCHEMA_COLUMNS = ["UNIT_OF_MEASURE_NAME", "TOTAL_QUANITY_IN_VMP_UNIT"];
const UNIT_DOSE_SCHEMA_COLUMNS = [
  "VMP_UNIT_DOSE_UNIT_OF_MEASURE_NAME",
  "TOTAL_QUANTITY_IN_VMP_UNIT_DOSE_UNIT_OF_MEASURE",
];

export function resourceFieldsUrl(resourceId: string): string {
  return `${CKAN}/datastore_search?resource_id=${encodeURIComponent(resourceId)}&limit=0`;
}

/** Detect which SCMD column layout a datastore resource has. */
export function detectScmdSchema(fields: string[]): ScmdSchemaKind | null {
  const set = new Set(fields.map((field) => field.trim().toUpperCase()));
  const hasAll = (columns: string[]) => columns.every((column) => set.has(column));
  if (hasAll(UNIT_DOSE_SCHEMA_COLUMNS)) return "unit-dose";
  if (hasAll(FINAL_SCHEMA_COLUMNS)) return "final";
  return null;
}

export function extractScmdFieldIds(body: unknown): string[] {
  const parsed = body as CkanDatastoreFieldsResponse | null;
  const fields = parsed?.result?.fields;
  if (!Array.isArray(fields)) return [];
  return fields
    .map((field) => (typeof field?.id === "string" ? field.id : ""))
    .filter((id) => id.length > 0);
}

interface CkanSqlRow {
  VMP_SNOMED_CODE?: unknown;
  VMP_PRODUCT_NAME?: unknown;
  YEAR_MONTH?: unknown;
  UNIT_NAME?: unknown;
  QTY?: unknown;
  COST?: unknown;
}

interface CkanSqlBody {
  success?: boolean | string;
  result?: {
    result?: { records?: CkanSqlRow[] };
    records?: CkanSqlRow[];
  };
}

export function packageShowUrl(packageId: string): string {
  return `${CKAN}/package_show?id=${encodeURIComponent(packageId)}`;
}

export function isDatastoreActive(resource: CkanPackageResource): boolean {
  const value = resource.datastore_active as unknown;
  return value === true || value === "true";
}

/** Parse `SCMD_PROVISIONAL_202610` / `SCMD_FINAL_202603` resource names. */
export function parseScmdResourceName(name: string): { period: string; yearMonth: number } | null {
  const match = /^SCMD_(?:FINAL|PROVISIONAL)_(\d{4})(\d{2})$/i.exec(name.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 2000 || year > 2099 || month < 1 || month > 12) return null;
  return { period: `${match[1]}-${match[2]}`, yearMonth: year * 100 + month };
}

/** Discover every datastore-active monthly resource from package metadata. */
export function discoverMonths(
  resourcesByEdition: Record<ScmdEdition, CkanPackageResource[]>,
): DiscoveredMonth[] {
  const byPeriod = new Map<string, DiscoveredMonth>();
  // Provisional first so a finalised resource wins when a month exists in both.
  for (const edition of ["provisional", "final"] as const) {
    for (const resource of resourcesByEdition[edition] ?? []) {
      if (!resource || typeof resource.id !== "string" || typeof resource.name !== "string") continue;
      if (!isDatastoreActive(resource)) continue;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resource.id)) continue;
      const parsed = parseScmdResourceName(resource.name);
      if (!parsed) continue;
      const existing = byPeriod.get(parsed.period);
      if (existing && existing.edition === "final" && edition === "provisional") continue;
      byPeriod.set(parsed.period, {
        period: parsed.period,
        yearMonth: parsed.yearMonth,
        resourceId: resource.id,
        edition,
      });
    }
  }
  return [...byPeriod.values()].sort((a, b) => b.yearMonth - a.yearMonth);
}

/** Sanitise the ingredient name for a case-insensitive LIKE in the CKAN SQL. */
export function sqlLikeTerm(input: string): string {
  return input
    .replace(/[%_\\`;]/g, " ")
    .replace(/'/g, "''")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export function buildScmdSql(resourceId: string, schema: ScmdSchemaKind, term: string): string {
  const quantityColumn =
    schema === "final" ? "TOTAL_QUANITY_IN_VMP_UNIT" : "TOTAL_QUANTITY_IN_VMP_UNIT_DOSE_UNIT_OF_MEASURE";
  const unitColumn = schema === "final" ? "UNIT_OF_MEASURE_NAME" : "VMP_UNIT_DOSE_UNIT_OF_MEASURE_NAME";
  const pattern = sqlLikeTerm(term).toUpperCase();
  return (
    `SELECT VMP_SNOMED_CODE, VMP_PRODUCT_NAME, YEAR_MONTH, MAX(${unitColumn}) AS UNIT_NAME, ` +
    `SUM(${quantityColumn}) AS QTY, SUM(INDICATIVE_COST) AS COST ` +
    `FROM \`${resourceId}\` WHERE UPPER(VMP_PRODUCT_NAME) LIKE '%${pattern}%' ` +
    `AND INDICATIVE_COST > 0 AND ${quantityColumn} > 0 ` +
    `GROUP BY VMP_SNOMED_CODE, VMP_PRODUCT_NAME, YEAR_MONTH`
  );
}

export function scmdSqlUrl(resourceId: string, schema: ScmdSchemaKind, term: string): string {
  const sql = buildScmdSql(resourceId, schema, term);
  return `${CKAN}/datastore_search_sql?resource_id=${encodeURIComponent(resourceId)}&sql=${encodeURIComponent(sql)}`;
}

export function extractScmdRecords(body: unknown): CkanSqlRow[] {
  const parsed = body as CkanSqlBody | null;
  if (!parsed) return [];
  const inner = parsed.result?.result ?? parsed.result;
  return Array.isArray(inner?.records) ? inner.records : [];
}

/** Convert a SCMD `YEAR_MONTH` value (e.g. 202610) to `YYYY-MM`, or null. */
export function formatYearMonth(value: unknown): string | null {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d{6}$/.test(value.trim())
        ? Number(value.trim())
        : Number.NaN;
  if (!Number.isInteger(numeric)) return null;
  const year = Math.floor(numeric / 100);
  const month = numeric % 100;
  if (year < 2000 || year > 2099 || month < 1 || month > 12) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const run = async (): Promise<void> => {
    for (;;) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      results[index] = await worker(items[index], index);
    }
  };
  const size = Math.max(1, Math.min(concurrency, items.length || 1));
  await Promise.all(Array.from({ length: size }, () => run()));
  return results;
}

export interface ScmdOptions {
  /** Number of most recent months to query (default 36, clamped 1..120). */
  monthsBack?: number;
  /** Parallel CKAN SQL requests (default 4). */
  concurrency?: number;
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

/**
 * Monthly England issue quantities for every VMP whose name contains the
 * ingredient, plus the latest period and whether it is provisional.
 */
export async function fetchScmd(ingredient: string, options: ScmdOptions = {}): Promise<Envelope<ScmdData>> {
  const rawTerm = ingredient.trim();
  const term = sqlLikeTerm(rawTerm);
  const monthsBack = clampInt(options.monthsBack, 36, 1, 120);
  const concurrency = clampInt(options.concurrency, 4, 1, 8);
  const metadataUrls = SCMD_PACKAGES.map((pkg) => packageShowUrl(pkg.id));
  const fallbackUrl = metadataUrls[0];
  if (!term) {
    return localErrorEnvelope<ScmdData>(NHS_SOURCE, fallbackUrl, "Enter a drug name or ingredient");
  }

  // 1. Package metadata: current resource ids (cached per session by URL).
  const packageEnvelopes = await Promise.all(
    SCMD_PACKAGES.map((pkg) => fetchJson<CkanPackageResponse>(packageShowUrl(pkg.id), NHS_SOURCE, NHS_FETCH)),
  );
  const resourcesByEdition: Record<ScmdEdition, CkanPackageResource[]> = { final: [], provisional: [] };
  const metadataErrors: string[] = [];
  for (let i = 0; i < SCMD_PACKAGES.length; i += 1) {
    const pkg = SCMD_PACKAGES[i];
    const envelope = packageEnvelopes[i];
    if (envelope.error || !envelope.data) {
      metadataErrors.push(`${pkg.edition}: ${envelope.error ?? "empty response"}`);
      continue;
    }
    const resources = envelope.data.result?.resources;
    if (!Array.isArray(resources)) {
      metadataErrors.push(`${pkg.edition}: package metadata had no resources list`);
      continue;
    }
    resourcesByEdition[pkg.edition] = resources;
  }
  // A metadata failure for one edition must not hide the other edition's data:
  // continue with whatever resolved and surface the failure on the envelope.
  const discovered = discoverMonths(resourcesByEdition);
  if (discovered.length === 0) {
    const failed = packageEnvelopes.find((envelope) => envelope.error);
    return {
      data: null,
      source: NHS_SOURCE,
      url: failed?.url ?? fallbackUrl,
      fetchedAt: failed?.fetchedAt ?? packageEnvelopes[0].fetchedAt,
      error:
        metadataErrors.length > 0
          ? `SCMD package metadata failed (${metadataErrors.join("; ")})`
          : "No datastore-active SCMD monthly resources found in package metadata",
      ...(failed?.status !== undefined ? { status: failed.status } : {}),
      urls: metadataUrls,
    };
  }

  const selected = discovered.slice(0, monthsBack).reverse();

  // 2. Per selected month: detect the resource's column layout, then run one
  //    grouped SQL query. Bounded concurrency keeps CKAN load reasonable.
  const schemaUrls = selected.map((month) => resourceFieldsUrl(month.resourceId));
  const monthResults = await mapWithConcurrency(
    selected,
    concurrency,
    async (month, index): Promise<{ month: DiscoveredMonth; envelope: Envelope<unknown>; url: string; sqlUrl?: string }> => {
      const fieldsEnvelope = await fetchJson<CkanDatastoreFieldsResponse>(schemaUrls[index], NHS_SOURCE, NHS_FETCH);
      if (fieldsEnvelope.error || !fieldsEnvelope.data) {
        return { month, envelope: { ...fieldsEnvelope, data: null }, url: schemaUrls[index] };
      }
      const fieldIds = extractScmdFieldIds(fieldsEnvelope.data);
      const schema = detectScmdSchema(fieldIds);
      if (!schema) {
        return {
          month,
          envelope: {
            data: null,
            source: NHS_SOURCE,
            url: schemaUrls[index],
            fetchedAt: fieldsEnvelope.fetchedAt,
            error: `Unsupported SCMD schema (fields: ${fieldIds.join(", ") || "none"})`,
          },
          url: schemaUrls[index],
        };
      }
      const sqlUrl = scmdSqlUrl(month.resourceId, schema, term);
      const sqlEnvelope = await fetchJson<unknown>(sqlUrl, NHS_SOURCE, NHS_FETCH);
      return { month, envelope: sqlEnvelope, url: sqlUrl, sqlUrl };
    },
  );
  const sqlUrls = monthResults.map((result) => result.sqlUrl).filter((url): url is string => Boolean(url));

  interface MutableVmp {
    snomedCode: string;
    name: string;
    unitName: string;
    values: Map<string, number>;
  }
  const vmpsByCode = new Map<string, MutableVmp>();
  const successfulMonths: string[] = [];
  const failures: Array<{ period: string; error: string; status?: number }> = [];

  for (const { month, envelope } of monthResults) {
    if (envelope.error || !envelope.data) {
      failures.push({
        period: month.period,
        error: envelope.error ?? "empty response",
        ...(envelope.status !== undefined ? { status: envelope.status } : {}),
      });
      continue;
    }
    successfulMonths.push(month.period);
    const records = extractScmdRecords(envelope.data);
    for (const row of records) {
      const snomedCode = typeof row.VMP_SNOMED_CODE === "string" ? row.VMP_SNOMED_CODE.trim() : String(row.VMP_SNOMED_CODE ?? "").trim();
      const name = typeof row.VMP_PRODUCT_NAME === "string" ? row.VMP_PRODUCT_NAME.trim() : "";
      const qty = Number(row.QTY);
      if (!snomedCode || !name || !Number.isFinite(qty) || qty < 0) continue;
      const unitName = typeof row.UNIT_NAME === "string" ? row.UNIT_NAME.trim() : "";
      let vmp = vmpsByCode.get(snomedCode);
      if (!vmp) {
        vmp = { snomedCode, name, unitName, values: new Map<string, number>() };
        vmpsByCode.set(snomedCode, vmp);
      } else if (unitName && !vmp.unitName) {
        vmp.unitName = unitName;
      }
      // Bucket by the row's own YEAR_MONTH when present, not by the resource id.
      const rowPeriod = formatYearMonth(row.YEAR_MONTH) ?? month.period;
      vmp.values.set(rowPeriod, (vmp.values.get(rowPeriod) ?? 0) + qty);
    }
  }

  const allUrls = [...metadataUrls, ...schemaUrls, ...sqlUrls];
  const metadataErrorParts =
    metadataErrors.length > 0 ? [`SCMD package metadata failed (${metadataErrors.join("; ")})`] : [];
  if (successfulMonths.length === 0) {
    const first = failures[0];
    const failedResult = monthResults.find((result) => result.month.period === first?.period);
    return {
      data: null,
      source: NHS_SOURCE,
      url: failedResult?.url ?? fallbackUrl,
      fetchedAt: monthResults[0]?.envelope.fetchedAt ?? packageEnvelopes[0].fetchedAt,
      error: [
        ...metadataErrorParts,
        `All ${selected.length} SCMD month queries failed (e.g. ${first?.period}: ${first?.error})`,
      ].join("; "),
      ...(first?.status !== undefined ? { status: first.status } : {}),
      urls: allUrls,
    };
  }

  // latestPeriod / isProvisional describe only a month whose query succeeded:
  // discovered is sorted newest-first, so the first success is the latest.
  const successfulSet = new Set(successfulMonths);
  const latestSuccessful = discovered.find((month) => successfulSet.has(month.period));
  if (!latestSuccessful) {
    return {
      data: null,
      source: NHS_SOURCE,
      url: fallbackUrl,
      fetchedAt: packageEnvelopes[0].fetchedAt,
      error: "No SCMD month query succeeded",
      urls: allUrls,
    };
  }

  const vmps: ScmdVmp[] = [...vmpsByCode.values()]
    .map((vmp) => {
      const series: ScmdPoint[] = [...vmp.values.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([period, value]) => ({ period, value }));
      const totalQuantity = series.reduce((sum, point) => sum + point.value, 0);
      return { snomedCode: vmp.snomedCode, name: vmp.name, unitName: vmp.unitName, series, totalQuantity };
    })
    .sort((a, b) => b.totalQuantity - a.totalQuantity || a.name.localeCompare(b.name));

  const data: ScmdData = {
    query: rawTerm.slice(0, 80),
    latestPeriod: latestSuccessful.period,
    isProvisional: latestSuccessful.edition === "provisional",
    months: successfulMonths.sort((a, b) => a.localeCompare(b)),
    provisionalMonths: selected.filter((month) => month.edition === "provisional" && successfulMonths.includes(month.period)).map((month) => month.period),
    vmps,
  };

  const envelope: Envelope<ScmdData> = {
    data,
    source: NHS_SOURCE,
    url: metadataUrls[0],
    fetchedAt: monthResults[monthResults.length - 1]?.envelope.fetchedAt ?? packageEnvelopes[0].fetchedAt,
    urls: allUrls,
  };
  const errorParts = [...metadataErrorParts];
  if (failures.length > 0) {
    errorParts.push(
      `${failures.length} of ${selected.length} SCMD month queries failed (${failures
        .map((failure) => `${failure.period}: ${failure.error}`)
        .join("; ")})`,
    );
  }
  if (errorParts.length > 0) envelope.error = errorParts.join("; ");
  return envelope;
}
