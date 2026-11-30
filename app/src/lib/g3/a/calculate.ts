import type { ActionResult } from "../index.ts";
import { failure } from "./portfolio.ts";

const SCALE = 1_000_000n;
const decimal = (value: unknown): bigint | null => {
  if (typeof value !== "string" || !/^\d{1,12}(?:\.\d{1,6})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * SCALE + BigInt(fraction.padEnd(6, "0"));
};
export const isDate = (input: unknown): input is string =>
  typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input) &&
  !Number.isNaN(Date.parse(input)) && new Date(input).toISOString().slice(0, 10) === input;

export type Weights = { W: string; T: string; F: string };
export const DEFAULT_WEIGHTS: Weights = { W: "0.50", T: "0.25", F: "0.25" };
export const TIE_RULE = "ascending_m3_midrank_then_dossier_id";
export const CALCULATION_VERSION = "studio-decimal/1";
export type Midrank = { numerator: number; denominator: number };

export function preference(midrank: Midrank | null, weights: unknown, T: unknown, F: unknown, rowId: string
): ActionResult<{ lower: number | null; upper: number | null; status: "complete" | "needs-evidence" | "ineligible" }> {
  const input = object(weights);
  const w = decimal(input.W), t = decimal(input.T), f = decimal(input.F);
  if (w === null || t === null || f === null || w + t + f !== SCALE) {
    return failure("weights", rowId, "invalid_weights", "Weights must sum to one.");
  }
  if (T !== 0 && T !== 1 && T !== null) return failure("T", rowId, "invalid_component", "Use 0, 1 or null.");
  if (F !== 0 && F !== 1 && F !== null) return failure("F", rowId, "invalid_component", "Use 0, 1 or null.");
  if (midrank && (!count(midrank.denominator, 1_000_000) || midrank.denominator === 0 || !count(midrank.numerator, midrank.denominator))) {
    return failure("midrank", rowId, "invalid_rank", "Use a frozen rank fraction.");
  }
  if (!midrank) return { ok: true, data: { lower: null, upper: null, status: "ineligible" } };
  const den = BigInt(midrank.denominator);
  const known = w * BigInt(midrank.numerator) + ((T === 1 ? t : 0n) + (F === 1 ? f : 0n)) * den;
  const unknown = ((T === null ? t : 0n) + (F === null ? f : 0n)) * den;
  const divisor = Number(SCALE * den);
  return { ok: true, data: {
    lower: Number(100n * known) / divisor, upper: Number(100n * (known + unknown)) / divisor,
    status: T === null || F === null ? "needs-evidence" : "complete",
  } };
}

export interface ScenarioInput {
  id: string;
  version: number;
  kind: "base" | "downside" | "delayed";
  currency: string;
  periodStart: string;
  periodEnd: string;
  unit: string;
  sellingMonths: number;
  unitsPerMonth: number | null;
  unitPrice: string;
  unitVariableCost: string;
  fixedCost: string;
  investment: string;
  conversion?: { from: string; rate: string; date: string; appliesTo: string[] };
  currencies?: Partial<Record<MoneyField, string>>;
}
const moneyFields = ["unitPrice", "unitVariableCost", "fixedCost", "investment"] as const;
type MoneyField = typeof moneyFields[number];

export interface StudioCalculation {
  calculationVersion: string;
  units: number;
  revenue: string;
  contribution: string;
  netAfterInvestment: string;
  simpleRoi: number | null;
  breakEvenUnits: string | null;
  breakEvenStatus: "reachable" | "unreachable";
}

export const object = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
export const validId = (value: unknown): value is string => typeof value === "string" && /^[\w-]{1,80}$/.test(value);
const currency = (value: unknown) => typeof value === "string" && /^[A-Z]{3}$/.test(value);
const count = (value: unknown, limit: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= limit;

export function calculateStudio(input: unknown): ActionResult<StudioCalculation> {
  const row = object(input);
  const id = validId(row.id) ? row.id : "scenario";
  const issue = (field: string, message: string) => failure(field, id, "invalid_scenario", message);
  if (!validId(row.id)) return issue("id", "Use a stable scenario ID.");
  if (!count(row.version, 1_000_000) || row.version < 1) return issue("version", "Supply a positive input version.");
  if (!["base", "downside", "delayed"].includes(row.kind as string)) return issue("kind", "Choose a scenario variant.");
  if (!currency(row.currency)) return issue("currency", "Use a three-letter currency code.");
  if (!isDate(row.periodStart) || !isDate(row.periodEnd) || row.periodEnd < row.periodStart) {
    return issue("periodStart", "Supply an ordered calendar period.");
  }
  const month = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
  if (!count(row.sellingMonths, month(row.periodEnd) - month(row.periodStart) + 1)) {
    return issue("sellingMonths", "Selling months must fit the scenario period.");
  }
  if (typeof row.unit !== "string" || !row.unit.trim() || !count(row.unitsPerMonth, 1_000_000_000)) {
    return issue("unitsPerMonth", "Supply a unit and whole units per selling month.");
  }
  const entered = object(row.currencies), fx = object(row.conversion);
  const amount = {} as Record<MoneyField, bigint>;
  for (const field of moneyFields) {
    const value = decimal(row[field]);
    if (value === null) return issue(field, "Use a nonnegative decimal with up to six fractional digits.");
    const code = Object.hasOwn(entered, field) ? entered[field] : row.currency;
    if (code === row.currency) {
      amount[field] = value * SCALE;
      continue;
    }
    const rate = decimal(fx.rate);
    if (!currency(code) || fx.from !== code || !isDate(fx.date) || rate === null || rate === 0n ||
        !Array.isArray(fx.appliesTo) || !fx.appliesTo.includes(field)) {
      return issue(field, "Supply a dated conversion for the entered currency.");
    }
    amount[field] = value * rate;
  }
  const units = row.sellingMonths * row.unitsPerMonth;
  const margin = amount.unitPrice - amount.unitVariableCost;
  const outlay = amount.fixedCost + amount.investment;
  const contribution = BigInt(units) * margin;
  const net = contribution - outlay;
  const revenue = BigInt(units) * amount.unitPrice;
  const max = (1n << 127n) - 1n;
  if ([revenue, contribution, net].some((value) => value > max || value < -max - 1n)) {
    return issue("unitsPerMonth", "The calculated amounts exceed the supported range.");
  }
  const breakEven = outlay === 0n ? 0n : margin <= 0n ? null : (outlay + margin - 1n) / margin;
  const format = (value: bigint) => {
    const digits = (value < 0n ? -value : value).toString().padStart(13, "0");
    const fraction = digits.slice(-12).replace(/0+$/, "");
    return (value < 0n ? "-" : "") + digits.slice(0, -12) + (fraction ? "." + fraction : "");
  };
  return { ok: true, data: {
    calculationVersion: CALCULATION_VERSION, units, revenue: format(revenue),
    contribution: format(contribution), netAfterInvestment: format(net),
    simpleRoi: amount.investment === 0n ? null : Number(net) / Number(amount.investment),
    breakEvenUnits: breakEven?.toString() ?? null,
    breakEvenStatus: breakEven === null ? "unreachable" : "reachable",
  } };
}
