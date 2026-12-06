import syntheticRecord from "../fixture.synthetic.json";
import { checkForecast, type ForecastRecord } from "../contract.ts";
import calciumMagnesiumFan from "./scmd-15226311000001101-428673006.fan.json";
import calciumMagnesiumRecord from "./scmd-15226311000001101-428673006.forecast.json";
import idebenoneFan from "./scmd-31719111000001108-428673006.fan.json";
import idebenoneRecord from "./scmd-31719111000001108-428673006.forecast.json";
import paraffinFan from "./scmd-3376211000001105-258682000.fan.json";
import paraffinRecord from "./scmd-3376211000001105-258682000.forecast.json";
import povidoneIodineFan from "./scmd-3440611000001103-3320111000001103.fan.json";
import povidoneIodineRecord from "./scmd-3440611000001103-3320111000001103.forecast.json";
import binimetinibFan from "./scmd-36391411000001103-428673006.fan.json";
import binimetinibRecord from "./scmd-36391411000001103-428673006.forecast.json";
import coAmoxiclavFan from "./scmd-41947011000001103-415818006.fan.json";
import coAmoxiclavRecord from "./scmd-41947011000001103-415818006.forecast.json";
import isoniazidFan from "./scmd-41950911000001103-428673006.fan.json";
import isoniazidRecord from "./scmd-41950911000001103-428673006.forecast.json";
import pyrazinamideFan from "./scmd-41954211000001104-428673006.fan.json";
import pyrazinamideRecord from "./scmd-41954211000001104-428673006.forecast.json";
import paracetamolFan from "./scmd-42109611000001109-428673006.fan.json";
import paracetamolRecord from "./scmd-42109611000001109-428673006.forecast.json";
import omeprazoleFan from "./scmd-42356411000001102-428641000.fan.json";
import omeprazoleRecord from "./scmd-42356411000001102-428641000.forecast.json";
import pyridoxalPhosphateFan from "./scmd-43170611000001104-428673006.fan.json";
import pyridoxalPhosphateRecord from "./scmd-43170611000001104-428673006.forecast.json";
import sodiumChlorideFan from "./scmd-4880611000001100-258773002.fan.json";
import sodiumChlorideRecord from "./scmd-4880611000001100-258773002.forecast.json";

export type MwForecast = ForecastRecord;

export const PACK_ZONES = {
  calibrated: { start: 1, end: 12 },
  indicative: { start: 13, end: 30 },
  scenario: { start: 31, end: 36 },
} as const;

type Zone = keyof typeof PACK_ZONES;
type MonthTiming = "elapsed" | "underway" | "prospective";
type Interval = [lower: number, upper: number];
type Intervals = Record<"50" | "80" | "95", Interval>;

export type FanMonth = {
  horizon: number;
  month: string;
  timing: MonthTiming;
  median: number;
} & (
  | { zone: "calibrated"; intervals: Intervals; assumption_range: null }
  | { zone: "indicative" | "scenario"; intervals: null; assumption_range: Interval }
);

const selectionGroups = {
  unit_leader: "high-volume",
  intermittent: "intermittent",
  declining: "declining",
} as const;

type Selection = keyof typeof selectionGroups;
type SelectionGroup = (typeof selectionGroups)[Selection];

type PersistenceModel = {
  centre: number;
  probability: number;
  calibration_dates: number;
  calibration_pairs: number;
};

type SourceReceipt = {
  month: string;
  file: string;
  resource_id: string;
  url: string;
  sha256: string;
  bytes: number;
  retrieved_on: string;
};

export type FanPack = {
  version: "e1p-fan-pack/1.0.0";
  series: {
    vmp_snomed_code: string;
    vmp_name: string;
    unit_id: string;
    unit_name: string;
    name_source_month: string;
    selection: Selection;
    intermittency: string;
    trend: string;
  };
  target: string;
  issue_date: string;
  decision_date: string;
  last_data_month: string;
  monthly: FanMonth[];
  historical_validation: {
    source: string;
    aggregate_sha256: string;
    tested_80pct_horizons: number[];
    "80pct_coverage_horizon_months": number;
    useful_fan_horizon_months: number;
    point_skill_horizon_months: number;
    scope: string;
  };
  monthly_assumption: string;
  persistence: {
    window_start: string;
    window_end: string;
    first_horizon: number;
    threshold_fraction: number;
    trailing_12_total: number;
    threshold_quantity: number;
    models: Record<"chronos" | "ets", PersistenceModel>;
    preferred_on_sealed_evidence: "chronos" | "ets";
    preference_basis: string;
    limit: string;
  };
  provenance: {
    method_version: string;
    model: { url: string; revision: string; weights_sha256: string; licence: string };
    dataset: { url: string; licence: string; edition: string };
    files: SourceReceipt[];
    quantity_filter: string;
  };
};

export type PackSummary = {
  id: string;
  vmpName: string;
  unit: string;
  selectionGroup: SelectionGroup;
  latestObservedMonth: string;
};

export type PackIssue = { id: string; reason: string };
export type ForecastPack = { record: MwForecast; fan: FanPack };
export type SyntheticForecastPack = { record: MwForecast; fan: null };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const isMonth = (value: unknown): value is string => typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
const isDay = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
const isQuantity = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isProbability = (value: unknown): value is number => isQuantity(value) && value <= 1;
const isCount = (value: unknown): value is number => isQuantity(value) && Number.isInteger(value) && value > 0;
const isSha256 = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const isSelection = (value: unknown): value is Selection =>
  typeof value === "string" && Object.hasOwn(selectionGroups, value);

function monthNumber(month: string): number {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
}

function containsMedian(value: unknown, median: number): value is Interval {
  return Array.isArray(value) && value.length === 2 &&
    isQuantity(value[0]) && isQuantity(value[1]) && value[0] <= median && median <= value[1];
}

function containsInterval(outer: Interval, inner: Interval): boolean {
  return outer[0] <= inner[0] && inner[1] <= outer[1];
}

function zoneAt(horizon: number): Zone {
  if (horizon <= PACK_ZONES.calibrated.end) return "calibrated";
  if (horizon <= PACK_ZONES.indicative.end) return "indicative";
  return "scenario";
}

function checkFan(value: unknown, id: string): { ok: true; fan: FanPack } | { ok: false; reason: string } {
  if (!isObject(value) || value.version !== "e1p-fan-pack/1.0.0") {
    return { ok: false, reason: "expected version e1p-fan-pack/1.0.0" };
  }
  const { series, monthly, persistence, provenance, historical_validation: history } = value;
  if (!isObject(series) || !isText(series.vmp_snomed_code) || !isText(series.unit_id) ||
      !isText(series.vmp_name) || !isText(series.unit_name) || !isMonth(series.name_source_month) ||
      !isSelection(series.selection) || !isText(series.intermittency) || !isText(series.trend)) {
    return { ok: false, reason: "invalid series metadata" };
  }
  if (id !== `scmd-${series.vmp_snomed_code}-${series.unit_id}`) {
    return { ok: false, reason: "series VMP and unit codes do not match the pack id" };
  }
  if (!isText(value.target) || !isText(value.monthly_assumption) || !isDay(value.issue_date) ||
      !isDay(value.decision_date) || !isMonth(value.last_data_month) ||
      series.name_source_month > value.last_data_month || value.last_data_month > value.decision_date.slice(0, 7)) {
    return { ok: false, reason: "invalid target, monthly assumption or pack dates" };
  }

  const lastHorizon = PACK_ZONES.scenario.end;
  if (!Array.isArray(monthly) || monthly.length !== lastHorizon) {
    return { ok: false, reason: `monthly must contain exactly ${lastHorizon} horizons` };
  }
  const origin = monthNumber(value.last_data_month);
  const decisionMonth = value.decision_date.slice(0, 7);
  for (const [index, point] of monthly.entries()) {
    const horizon = index + 1;
    const zone = zoneAt(horizon);
    const label = `monthly horizon ${horizon}`;
    if (!isObject(point) || point.horizon !== horizon || !isMonth(point.month) ||
        monthNumber(point.month) !== origin + horizon || !isQuantity(point.median)) {
      return { ok: false, reason: `${label}: invalid horizon, month or median` };
    }
    const timing = point.month < decisionMonth ? "elapsed" : point.month === decisionMonth ? "underway" : "prospective";
    if (point.zone !== zone || point.timing !== timing) {
      return { ok: false, reason: `${label}: expected zone ${zone} and timing ${timing}` };
    }
    if (zone === "calibrated") {
      const { intervals, median } = point;
      if (!isObject(intervals) || !containsMedian(intervals["50"], median) ||
          !containsMedian(intervals["80"], median) || !containsMedian(intervals["95"], median) ||
          !containsInterval(intervals["80"], intervals["50"]) ||
          !containsInterval(intervals["95"], intervals["80"]) || point.assumption_range !== null) {
        return { ok: false, reason: `${label}: expected nested 50%, 80% and 95% intervals around the median` };
      }
    } else if (point.intervals !== null || !containsMedian(point.assumption_range, point.median)) {
      return { ok: false, reason: `${label}: expected an assumption range without calibrated intervals` };
    }
  }

  if (!isObject(history) || !isText(history.source) || !isSha256(history.aggregate_sha256) ||
      !Array.isArray(history.tested_80pct_horizons) || !history.tested_80pct_horizons.every(isCount) ||
      history["80pct_coverage_horizon_months"] !== PACK_ZONES.calibrated.end ||
      !isCount(history.useful_fan_horizon_months) || history.point_skill_horizon_months !== PACK_ZONES.indicative.end ||
      !isText(history.scope)) {
    return { ok: false, reason: "invalid historical validation metadata" };
  }

  if (!isObject(persistence) || !isMonth(persistence.window_start) || !isMonth(persistence.window_end) ||
      monthNumber(persistence.window_end) !== monthNumber(persistence.window_start) + 11 ||
      persistence.first_horizon !== monthNumber(persistence.window_start) - origin ||
      !isCount(persistence.first_horizon) || !isProbability(persistence.threshold_fraction) ||
      !isQuantity(persistence.trailing_12_total) || !isQuantity(persistence.threshold_quantity) ||
      !isText(persistence.preference_basis) || !isText(persistence.limit) ||
      (persistence.preferred_on_sealed_evidence !== "chronos" && persistence.preferred_on_sealed_evidence !== "ets") ||
      !isObject(persistence.models)) {
    return { ok: false, reason: "invalid persistence metadata" };
  }
  for (const model of ["chronos", "ets"] as const) {
    const estimate = persistence.models[model];
    if (!isObject(estimate) || !isQuantity(estimate.centre) || !isProbability(estimate.probability) ||
        !isCount(estimate.calibration_dates) || !isCount(estimate.calibration_pairs)) {
      return { ok: false, reason: `invalid persistence estimate for ${model}; probability must be in [0, 1]` };
    }
  }

  if (!isObject(provenance) || !isText(provenance.method_version) || !isText(provenance.quantity_filter) ||
      !isObject(provenance.model) || !isText(provenance.model.url) || !isText(provenance.model.revision) ||
      !isSha256(provenance.model.weights_sha256) || !isText(provenance.model.licence) ||
      !isObject(provenance.dataset) || !isText(provenance.dataset.url) || !isText(provenance.dataset.licence) ||
      !isText(provenance.dataset.edition) || !Array.isArray(provenance.files) || provenance.files.length === 0) {
    return { ok: false, reason: "invalid provenance metadata" };
  }
  for (const [index, receipt] of provenance.files.entries()) {
    if (!isObject(receipt) || !isMonth(receipt.month) || !isText(receipt.file) || !isText(receipt.resource_id) ||
        !isText(receipt.url) || !isSha256(receipt.sha256) || !isCount(receipt.bytes) || !isDay(receipt.retrieved_on)) {
      return { ok: false, reason: `invalid provenance receipt at index ${index}` };
    }
  }
  return { ok: true, fan: value as FanPack };
}

const bundledPacks: readonly (readonly [id: string, record: unknown, fan: unknown])[] = [
  ["scmd-15226311000001101-428673006", calciumMagnesiumRecord, calciumMagnesiumFan],
  ["scmd-31719111000001108-428673006", idebenoneRecord, idebenoneFan],
  ["scmd-3376211000001105-258682000", paraffinRecord, paraffinFan],
  ["scmd-3440611000001103-3320111000001103", povidoneIodineRecord, povidoneIodineFan],
  ["scmd-36391411000001103-428673006", binimetinibRecord, binimetinibFan],
  ["scmd-41947011000001103-415818006", coAmoxiclavRecord, coAmoxiclavFan],
  ["scmd-41950911000001103-428673006", isoniazidRecord, isoniazidFan],
  ["scmd-41954211000001104-428673006", pyrazinamideRecord, pyrazinamideFan],
  ["scmd-42109611000001109-428673006", paracetamolRecord, paracetamolFan],
  ["scmd-42356411000001102-428641000", omeprazoleRecord, omeprazoleFan],
  ["scmd-43170611000001104-428673006", pyridoxalPhosphateRecord, pyridoxalPhosphateFan],
  ["scmd-4880611000001100-258773002", sodiumChlorideRecord, sodiumChlorideFan],
];

function validatePair(id: string, recordValue: unknown, fanValue: unknown): ForecastPack | string {
  const recordCheck = checkForecast(recordValue);
  if (!recordCheck.ok) return `Forecast record: ${recordCheck.errors.join("; ")}`;
  const fanCheck = checkFan(fanValue, id);
  if (!fanCheck.ok) return `Fan pack: ${fanCheck.reason}`;

  const { record } = recordCheck;
  const { fan } = fanCheck;
  if (record.synthetic) return "Forecast record: a bundled NHS record must have synthetic set to false";
  if (record.unit !== fan.series.unit_name || record.issue_date !== fan.issue_date) {
    return "Forecast record: unit and issue date must agree with the fan pack";
  }
  const referencesFan = record.scenarios.some(({ assumptions }) =>
    assumptions.some(({ key, value }) => key === "Fan source file" && value === `${id}.fan.json`));
  if (!referencesFan) return "Forecast record: the scenario must reference the paired fan filename";

  return { record, fan };
}

const accepted = new Map<string, ForecastPack>();
const issues = new Map<string, string>();
for (const [id, record, fan] of bundledPacks) {
  const result = validatePair(id, record, fan);
  if (typeof result === "string") issues.set(id, result);
  else accepted.set(id, result);
}

export function listPacks(): PackSummary[] {
  return Array.from(accepted, ([id, { fan }]) => ({
    id,
    vmpName: fan.series.vmp_name,
    unit: fan.series.unit_name,
    selectionGroup: selectionGroups[fan.series.selection],
    latestObservedMonth: fan.last_data_month,
  }));
}

/** Show these reasons beside the pack picker, including when no packs can be listed. */
export function listPackIssues(): PackIssue[] {
  return Array.from(issues, ([id, reason]) => ({ id, reason }));
}

export function loadPack(id: string, options?: { synthetic?: false }): ForecastPack;
export function loadPack(id: undefined, options: { synthetic: true }): SyntheticForecastPack;
export function loadPack(id: string | undefined, options?: { synthetic?: boolean }): ForecastPack | SyntheticForecastPack {
  if (options?.synthetic === true) {
    const result = checkForecast(syntheticRecord);
    if (!result.ok) throw new Error(`Synthetic forecast: ${result.errors.join("; ")}`);
    if (!result.record.synthetic) throw new Error("Synthetic forecast: synthetic must be true");
    return { record: structuredClone(result.record), fan: null };
  }

  const pack = id === undefined ? undefined : accepted.get(id);
  if (pack) return structuredClone(pack);
  const reason = id === undefined ? undefined : issues.get(id);
  if (reason) throw new Error(`Forecast pack ${id} was excluded. ${reason}`);
  throw new Error(`Unknown forecast pack: ${id ?? "(missing id)"}`);
}
