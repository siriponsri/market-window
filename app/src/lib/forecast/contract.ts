// Commercial forecast record (mw-forecast/0.2.0). It is separate from mw-research/1.x on purpose: the
// historical research record carries a 12-month horizon and an observed entry date, so a simulated
// launch date never goes there. This record is optional. A dossier without it shows every field as
// unavailable. The numerical service computes every value; the page never multiplies or rounds them.
// Design source: the co-planner's RS-ARCH-RESEARCH section 3 (flow 4 and the integration contract).

export const FORECAST_VERSION = "mw-forecast/0.2.0";

export const KINDS = ["measured", "calibrated_distribution", "scenario", "unavailable"] as const;
export type ValueKind = (typeof KINDS)[number];

export const FIELDS = ["market_units", "entrant_share", "entrant_units", "unit_price", "gross_value"] as const;
export type FieldName = (typeof FIELDS)[number];

export const YEARS = 5;

export type YearValue = {
  /** 1 is the first full year after the modelled launch period. */
  year: number;
  kind: ValueKind;
  /** The 80% interval. A measured point value repeats the same number three times. Null when unavailable. */
  median: number | null;
  low80: number | null;
  high80: number | null;
  /** A measured or calibrated value names a source and a receipt. */
  source_id: string | null;
  receipt_id: string | null;
  /** A scenario value names its scenario. */
  scenario_id: string | null;
  /** ISO date the measured value was observed. Never later than the issue date. */
  observed_on: string | null;
  /** Required when unavailable: why the data cannot measure this quantity. */
  reason: string | null;
};

export type Field = {
  name: FieldName;
  /** The unit all five years share. Share is a fraction, price is "<currency> per <unit>". */
  unit: string;
  currency: string | null;
  values: YearValue[];
};

export type Source = { id: string; label: string; receipt_id: string; retrieved_on: string };
export type Scenario = { id: string; label: string; assumptions: { key: string; value: string }[] };

export type ForecastRecord = {
  version: typeof FORECAST_VERSION;
  /** Producer-assigned ID for this issued record. Keep it stable and assign a new ID to each revision. */
  forecast_id: string;
  /** True for invented placeholder values. The panel shows a visible notice for it. */
  synthetic: boolean;
  issue_date: string;
  launch: {
    /** The launch period the team plans, for example 2027-Q3. */
    planned_period: string;
    /** The launch period the model simulated. A simulated date, never an observation. */
    modelled_period: string;
    modelled_kind: "simulated";
    /** Set only when entry has been observed, on or before the issue date. Otherwise null. */
    observed_entry_date: string | null;
  };
  /** The sales channel the market units are counted in. */
  channel: string;
  /** The counting unit shared by market units and entrant units. */
  unit: string;
  price_basis: string;
  currency: string;
  /** Year of the price level, for example 2026. */
  price_vintage: number;
  supplier_definition: string;
  baseline_ids: string[];
  /** Years from launch for which a calibrated distribution is validated. 0 means none. */
  validated_horizon_years: number;
  sources: Source[];
  scenarios: Scenario[];
  fields: Field[];
};

export type Check = { ok: true; record: ForecastRecord } | { ok: false; errors: string[] };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const period = (v: unknown): v is string => typeof v === "string" && /^\d{4}(-Q[1-4])?$/.test(v);

/** First calendar day of a period such as 2027 or 2027-Q3. */
export function periodStart(p: string): string {
  const q = /^(\d{4})-Q([1-4])$/.exec(p);
  return q ? `${q[1]}-${String((Number(q[2]) - 1) * 3 + 1).padStart(2, "0")}-01` : `${p.slice(0, 4)}-01-01`;
}
/** Last calendar day of a period (quarter ends are 31 Mar, 30 Jun, 30 Sep, 31 Dec). */
export function periodEnd(p: string): string {
  const q = /^(\d{4})-Q([1-4])$/.exec(p);
  if (!q) return `${p.slice(0, 4)}-12-31`;
  return `${q[1]}-${["03-31", "06-30", "09-30", "12-31"][Number(q[2]) - 1]}`;
}

/** What a field's unit must be, given the record. This is what stops mixed units and currencies. */
export function expectedUnit(name: FieldName, record: { unit: string; currency: string }): string {
  if (name === "entrant_share") return "share";
  if (name === "unit_price") return `${record.currency} per ${record.unit}`;
  if (name === "gross_value") return record.currency;
  return record.unit;
}

/** Shape and invariant check before any value reaches the screen. Collects every problem. */
export function checkForecast(value: unknown): Check {
  const errors: string[] = [];
  if (!isObject(value)) return { ok: false, errors: ["record is not an object"] };
  if (value.version !== FORECAST_VERSION) errors.push(`version must be ${FORECAST_VERSION}`);
  if (!text(value.forecast_id)) errors.push("forecast_id must be a non-empty string");
  if (typeof value.synthetic !== "boolean") errors.push("synthetic must be a boolean");
  if (!isDay(value.issue_date)) errors.push("issue_date must be yyyy-mm-dd");
  for (const key of ["channel", "unit", "price_basis", "supplier_definition"] as const) if (!text(value[key])) errors.push(`${key} is missing`);
  if (!text(value.currency) || !/^[A-Z]{3}$/.test(value.currency)) errors.push("currency must be a three-letter ISO 4217 code");
  if (!Number.isInteger(value.price_vintage)) errors.push("price_vintage must be a year");
  if (!Array.isArray(value.baseline_ids) || value.baseline_ids.length === 0 || !value.baseline_ids.every(text)) errors.push("baseline_ids must list at least one baseline");
  const horizon = value.validated_horizon_years;
  if (!Number.isInteger(horizon) || (horizon as number) < 0 || (horizon as number) > YEARS) errors.push(`validated_horizon_years must be an integer from 0 to ${YEARS}`);
  const issue = isDay(value.issue_date) ? value.issue_date : null;

  // Launch dates: a simulated date never sits in an observed-entry field.
  const launch = value.launch;
  if (!isObject(launch)) errors.push("launch is missing");
  else {
    if (!period(launch.planned_period)) errors.push("launch.planned_period must be yyyy or yyyy-Qn");
    if (!period(launch.modelled_period)) errors.push("launch.modelled_period must be yyyy or yyyy-Qn");
    if (launch.modelled_kind !== "simulated") errors.push('launch.modelled_kind must be "simulated"');
    const observed = launch.observed_entry_date;
    if (observed !== null) {
      if (!isDay(observed)) errors.push("launch.observed_entry_date must be null or yyyy-mm-dd");
      else {
        if (issue && observed > issue) errors.push("launch.observed_entry_date is after the issue date, so it is a simulated date and cannot be an observation");
        if (period(launch.modelled_period) && observed >= periodStart(launch.modelled_period) && observed <= periodEnd(launch.modelled_period) && issue && periodEnd(launch.modelled_period) > issue)
          errors.push("launch.observed_entry_date lies inside the simulated launch period");
      }
    }
  }

  const sourceIds = new Set<string>();
  if (!Array.isArray(value.sources)) errors.push("sources must be an array");
  else
    value.sources.forEach((s, i) => {
      if (!isObject(s) || !text(s.id) || !text(s.label) || !text(s.receipt_id) || !isDay(s.retrieved_on)) return void errors.push(`sources[${i}] needs id, label, receipt_id and retrieved_on`);
      if (issue && s.retrieved_on > issue) errors.push(`sources[${i}] was retrieved after the issue date`);
      sourceIds.add(s.id);
    });
  const sources = new Map<string, Source>(Array.isArray(value.sources) ? (value.sources.filter((s) => isObject(s) && text(s.id)) as Source[]).map((s) => [s.id, s]) : []);

  const scenarioIds = new Set<string>();
  if (!Array.isArray(value.scenarios)) errors.push("scenarios must be an array");
  else
    value.scenarios.forEach((s, i) => {
      if (!isObject(s) || !text(s.id) || !text(s.label) || !Array.isArray(s.assumptions) || s.assumptions.length === 0 || !s.assumptions.every((a) => isObject(a) && text(a.key) && text(a.value)))
        return void errors.push(`scenarios[${i}] needs id, label and at least one assumption with key and value`);
      scenarioIds.add(s.id);
    });

  if (!Array.isArray(value.fields)) errors.push("fields must be an array");
  else {
    const names = value.fields.map((f) => (isObject(f) ? f.name : undefined));
    for (const name of FIELDS) if (!names.includes(name)) errors.push(`field ${name} is missing`);
    value.fields.forEach((f, i) => {
      if (!isObject(f) || !FIELDS.includes(f.name as FieldName)) return void errors.push(`fields[${i}].name is not in the closed set`);
      const name = f.name as FieldName;
      const at = `field ${name}`;
      if (names.indexOf(name) !== i) errors.push(`${at} is repeated`);
      const base = { unit: text(value.unit) ? value.unit : "", currency: text(value.currency) ? value.currency : "" };
      const want = expectedUnit(name, base);
      if (f.unit !== want) errors.push(`${at} unit is ${JSON.stringify(f.unit)}, expected ${JSON.stringify(want)} (no mixed units or currencies)`);
      const priced = name === "unit_price" || name === "gross_value";
      if (priced && f.currency !== value.currency) errors.push(`${at} currency is ${JSON.stringify(f.currency)}, expected ${JSON.stringify(value.currency)}`);
      if (!priced && f.currency !== null) errors.push(`${at} must not carry a currency`);
      if (!Array.isArray(f.values) || f.values.length !== YEARS) return void errors.push(`${at} needs exactly ${YEARS} annual values`);
      f.values.forEach((v, j) => {
        const va = `${at}, year ${j + 1}`;
        if (!isObject(v)) return void errors.push(`${va} is not an object`);
        if ("unit" in v && v.unit !== f.unit) errors.push(`${va}: unit differs from the field`);
        if ("currency" in v && v.currency !== f.currency) errors.push(`${va}: currency differs from the field`);
        if (v.year !== j + 1) errors.push(`${va}: year must be ${j + 1}`);
        if (!KINDS.includes(v.kind as ValueKind)) return void errors.push(`${va}: kind is not in the closed set`);
        const kind = v.kind as ValueKind;
        if (kind === "unavailable") {
          if (!text(v.reason)) errors.push(`${va}: an unavailable value needs a reason`);
          if (v.median !== null || v.low80 !== null || v.high80 !== null) errors.push(`${va}: an unavailable value must not carry a number`);
          return;
        }
        if (!num(v.median) || !num(v.low80) || !num(v.high80)) return void errors.push(`${va}: needs median, low80 and high80`);
        if (!(v.low80 <= v.median && v.median <= v.high80)) errors.push(`${va}: the 80% interval must satisfy low80 <= median <= high80`);
        if (v.low80 < 0) errors.push(`${va}: values cannot be negative`);
        if (name === "entrant_share" && v.high80 > 1) errors.push(`${va}: share is a fraction and cannot exceed 1`);
        if (kind === "scenario") {
          if (!text(v.scenario_id)) errors.push(`${va}: a scenario value needs a scenario id`);
          else if (!scenarioIds.has(v.scenario_id)) errors.push(`${va}: scenario id ${v.scenario_id} is not defined`);
        } else {
          // Measured and calibrated values trace to a dated source and receipt.
          if (!text(v.source_id)) errors.push(`${va}: a ${kind} value needs a source id`);
          else if (!sourceIds.has(v.source_id)) errors.push(`${va}: source id ${v.source_id} is not defined`);
          if (!text(v.receipt_id)) errors.push(`${va}: a ${kind} value needs a receipt id`);
          else if (text(v.source_id) && sources.get(v.source_id)?.receipt_id !== v.receipt_id) errors.push(`${va}: receipt ${v.receipt_id} does not belong to source ${v.source_id}`);
        }
        if (kind === "measured") {
          if (!isDay(v.observed_on)) errors.push(`${va}: a measured value needs observed_on`);
          else if (issue && v.observed_on > issue) errors.push(`${va}: observed_on is after the issue date, so it cannot be measured`);
          if (!(v.low80 === v.median && v.median === v.high80)) errors.push(`${va}: a measured point value repeats the same number in median, low80 and high80`);
        }
        if (kind === "calibrated_distribution" && Number.isInteger(horizon) && j + 1 > (horizon as number))
          errors.push(`${va}: a calibrated distribution is only allowed inside the validated horizon of ${horizon} year(s)`);
      });
    });
  }
  return errors.length ? { ok: false, errors } : { ok: true, record: value as unknown as ForecastRecord };
}

export const fieldOf = (record: ForecastRecord, name: FieldName): Field => record.fields.find((f) => f.name === name)!;
