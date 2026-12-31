// Pure TypeScript damped ETS forecast for the live NHS SCMD monthly series.
// Additive trend damped (Holt, phi), optional additive seasonality estimated by
// classical centred-moving-average decomposition and held fixed. Parameters are
// chosen by a deterministic grid search on one-step squared error. The 80%
// interval uses the ETS(A,Ad,N) innovation variance with normal quantile 1.2816.
// For non-negative issue quantities the lower 80% bound is clamped at 0 and each
// point carries `clampedAtZero: true` when that happened. A lastPeriod after the
// as-of month (negative reporting lag) is rejected. No randomness, no model
// calls, no data access.

export const Z80 = 1.2815515655446004;
export const DEFAULT_HORIZON = 12;

export interface ForecastOptions {
  /** Forecast steps ahead (months), default 12. */
  horizon?: number;
  /** Seasonal period (months); 0/absent disables seasonality. Needs >= 2 full seasons. */
  seasonLength?: number;
  /** Fixed smoothing parameters for tests/reproducibility. If omitted, grid-searched. */
  alpha?: number;
  beta?: number;
  phi?: number;
  /** Last observed period `YYYY-MM`; when set, points get period labels and the lag is reported. */
  lastPeriod?: string;
  /** Reference instant for the reporting lag (default now). */
  asOf?: Date | string;
}

export interface ForecastParams {
  alpha: number;
  beta: number;
  phi: number;
}

export interface ForecastPoint {
  step: number;
  period: string | null;
  mean: number;
  /** Raw lower bound clamped to 0 for non-negative quantities. */
  lower80: number;
  upper80: number;
  /** True when the raw lower bound was below 0 and `lower80` was clamped to 0. */
  clampedAtZero: boolean;
}

export interface ForecastResult {
  model: "damped-ets-additive-trend" | "damped-ets-additive-trend-seasonal";
  horizon: number;
  seasonLength: number | null;
  params: ForecastParams;
  /** One-step residual standard deviation (innovation scale). */
  sigma: number;
  level: 80;
  z: number;
  lastPeriod: string | null;
  /** Months from the last data period to the as-of month (e.g. Oct data in Dec -> 2). */
  reportingLagMonths: number | null;
  asOf: string;
  points: ForecastPoint[];
}

const PERIOD_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

export function addMonths(period: string, steps: number): string {
  const match = PERIOD_RE.exec(period);
  if (!match) throw new RangeError(`Invalid period "${period}"; expected YYYY-MM`);
  const total = Number(match[1]) * 12 + (Number(match[2]) - 1) + steps;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12 + 1;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

export function reportingLagMonths(lastPeriod: string, asOf: Date | string = new Date()): number {
  const match = PERIOD_RE.exec(lastPeriod);
  if (!match) throw new RangeError(`Invalid period "${lastPeriod}"; expected YYYY-MM`);
  const date = typeof asOf === "string" ? new Date(asOf) : asOf;
  if (Number.isNaN(date.getTime())) throw new RangeError("Invalid asOf date");
  const lag = (date.getUTCFullYear() - Number(match[1])) * 12 + (date.getUTCMonth() + 1 - Number(match[2]));
  if (lag < 0) {
    throw new RangeError(`lastPeriod "${lastPeriod}" is after the as-of month ${date.toISOString().slice(0, 7)}`);
  }
  return lag;
}

/**
 * Classical additive seasonal indices (centred moving averages), centred to sum
 * to zero. For an even period the moving average uses half weights at the ends.
 */
export function seasonalIndices(values: number[], period: number): number[] {
  const n = values.length;
  const sums = new Array<number>(period).fill(0);
  const counts = new Array<number>(period).fill(0);
  const half = Math.floor(period / 2);
  for (let t = 0; t < n; t += 1) {
    let ma: number | null = null;
    if (period % 2 === 0) {
      const p = period / 2;
      if (t - p >= 0 && t + p < n) {
        let total = 0.5 * values[t - p] + 0.5 * values[t + p];
        for (let i = t - p + 1; i < t + p; i += 1) total += values[i];
        ma = total / period;
      }
    } else if (t - half >= 0 && t + half < n) {
      let total = 0;
      for (let i = t - half; i <= t + half; i += 1) total += values[i];
      ma = total / period;
    }
    if (ma !== null) {
      sums[t % period] += values[t] - ma;
      counts[t % period] += 1;
    }
  }
  const raw = sums.map((sum, i) => (counts[i] > 0 ? sum / counts[i] : 0));
  const mean = raw.reduce((a, b) => a + b, 0) / period;
  const centred = raw.map((value) => value - mean);
  // Remove any residual floating drift so the indices sum to zero.
  const drift = centred.reduce((a, b) => a + b, 0) / period;
  return centred.map((value) => value - drift);
}

interface FitState {
  level: number;
  trend: number;
  sse: number;
}

/** Run the damped-trend recursions on the (seasonally adjusted) series. */
function runDamped(z: number[], alpha: number, beta: number, phi: number): FitState {
  let level = z[0];
  let trend = z[1] - z[0];
  let sse = 0;
  for (let t = 1; t < z.length; t += 1) {
    const fitted = level + phi * trend;
    const error = z[t] - fitted;
    sse += error * error;
    level = fitted + alpha * error;
    trend = phi * trend + beta * error;
  }
  return { level, trend, sse };
}

const ACTIVE_GRID = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95];
const DAMPED_GRID = [0.8, 0.85, 0.9, 0.94, 0.97];
const TREND_GRID = [0, 0.03, 0.06, 0.1, 0.2, 0.4];

function validateParam(name: string, value: number, min: number, max: number, inclusiveMin: boolean): void {
  if (!Number.isFinite(value) || (inclusiveMin ? value < min : value <= min) || value > max) {
    throw new RangeError(`${name} must be in ${inclusiveMin ? "[" : "("}${min}, ${max}]`);
  }
}

function selectParams(
  z: number[],
  options: ForecastOptions,
): { params: ForecastParams; state: FitState } {
  const fixedAlpha = options.alpha;
  const fixedBeta = options.beta;
  const fixedPhi = options.phi;
  if (fixedAlpha !== undefined) validateParam("alpha", fixedAlpha, 0, 1, false);
  if (fixedBeta !== undefined) validateParam("beta", fixedBeta, 0, 1, true);
  if (fixedPhi !== undefined) validateParam("phi", fixedPhi, 0, 1, false);

  if (fixedAlpha !== undefined && fixedBeta !== undefined && fixedPhi !== undefined) {
    const params = { alpha: fixedAlpha, beta: fixedBeta, phi: fixedPhi };
    return { params, state: runDamped(z, params.alpha, params.beta, params.phi) };
  }

  const alphas = fixedAlpha !== undefined ? [fixedAlpha] : ACTIVE_GRID;
  const betas = fixedBeta !== undefined ? [fixedBeta] : TREND_GRID;
  const phis = fixedPhi !== undefined ? [fixedPhi] : DAMPED_GRID;
  let best: { params: ForecastParams; state: FitState } | null = null;
  for (const alpha of alphas) {
    for (const beta of betas) {
      for (const phi of phis) {
        const state = runDamped(z, alpha, beta, phi);
        if (best === null || state.sse < best.state.sse - 1e-12) {
          best = { params: { alpha, beta, phi }, state };
        }
      }
    }
  }
  return best as { params: ForecastParams; state: FitState };
}

/**
 * Damped ETS forecast with an 80% interval. Deterministic; pure function.
 * Throws RangeError/TypeError for invalid input (this is a computation, not an
 * adapter, so the UI calls it inside its own error boundary).
 */
export function dampedEtsForecast(values: number[], options: ForecastOptions = {}): ForecastResult {
  if (!Array.isArray(values) || values.length < 2) {
    throw new TypeError("At least 2 observations are required to fit a damped trend");
  }
  if (values.some((value) => typeof value !== "number" || !Number.isFinite(value))) {
    throw new TypeError("All observations must be finite numbers");
  }
  const n = values.length;
  const horizon = clampInt(options.horizon, DEFAULT_HORIZON, 1, 120);
  const requestedSeason = options.seasonLength ?? 0;
  const season =
    Number.isInteger(requestedSeason) && requestedSeason >= 2 && n >= 2 * requestedSeason ? requestedSeason : 0;

  const indices = season > 0 ? seasonalIndices(values, season) : [];
  const z = values.map((value, t) => value - (season > 0 ? indices[t % season] : 0));
  const { params, state } = selectParams(z, options);

  // Residual scale. df: n-1 residuals minus two state parameters (floored at 1).
  const df = Math.max(1, n - 3);
  const sigma = Math.sqrt(state.sse / df);

  // Innovation variance coefficients for ETS(A,Ad,N):
  // c_0 = 1, c_j = h^T A^(j-1) g with A=[[1,phi],[0,phi]], g=[alpha,beta], h=[1,phi].
  const c: number[] = [1];
  let v0 = params.alpha;
  let v1 = params.beta;
  for (let j = 1; j < horizon; j += 1) {
    c.push(v0 + params.phi * v1);
    const next0 = v0 + params.phi * v1;
    const next1 = params.phi * v1;
    v0 = next0;
    v1 = next1;
  }
  const varianceFactor: number[] = [];
  let cumulative = 0;
  for (let j = 0; j < horizon; j += 1) {
    cumulative += c[j] * c[j];
    varianceFactor.push(cumulative);
  }

  const lastPeriod = options.lastPeriod ?? null;
  if (lastPeriod !== null && !PERIOD_RE.test(lastPeriod)) {
    throw new RangeError(`Invalid lastPeriod "${lastPeriod}"; expected YYYY-MM`);
  }
  const asOfDate = options.asOf === undefined ? new Date() : typeof options.asOf === "string" ? new Date(options.asOf) : options.asOf;
  if (Number.isNaN(asOfDate.getTime())) throw new RangeError("Invalid asOf date");
  const lag = lastPeriod === null ? null : reportingLagMonths(lastPeriod, asOfDate);

  const points: ForecastPoint[] = [];
  let phiPower = 1;
  let dampSum = 0;
  for (let h = 1; h <= horizon; h += 1) {
    phiPower *= params.phi;
    dampSum += phiPower;
    const seasonalFuture = season > 0 ? indices[(n - 1 + h) % season] : 0;
    const mean = state.level + dampSum * state.trend + seasonalFuture;
    const halfWidth = Z80 * sigma * Math.sqrt(varianceFactor[h - 1]);
    const rawLower = mean - halfWidth;
    const clampedAtZero = rawLower < 0;
    points.push({
      step: h,
      period: lastPeriod === null ? null : addMonths(lastPeriod, h),
      mean,
      lower80: clampedAtZero ? 0 : rawLower,
      upper80: mean + halfWidth,
      clampedAtZero,
    });
  }

  return {
    model: season > 0 ? "damped-ets-additive-trend-seasonal" : "damped-ets-additive-trend",
    horizon,
    seasonLength: season > 0 ? season : null,
    params,
    sigma,
    level: 80,
    z: Z80,
    lastPeriod,
    reportingLagMonths: lag,
    asOf: asOfDate.toISOString(),
    points,
  };
}

export interface SeriesPoint {
  period: string;
  value: number;
}

/** Forecast a `YYYY-MM` monthly series; labels points and reports the reporting lag. */
export function forecastSeries(series: SeriesPoint[], options: ForecastOptions = {}): ForecastResult {
  if (!Array.isArray(series) || series.length < 2) {
    throw new TypeError("At least 2 monthly observations are required");
  }
  const sorted = [...series].sort((a, b) => a.period.localeCompare(b.period));
  for (const point of sorted) {
    if (!PERIOD_RE.test(point.period)) throw new RangeError(`Invalid period "${point.period}"; expected YYYY-MM`);
  }
  const lastPeriod = options.lastPeriod ?? sorted[sorted.length - 1].period;
  return dampedEtsForecast(sorted.map((point) => point.value), { ...options, lastPeriod });
}
