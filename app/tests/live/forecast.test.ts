import { describe, expect, it } from "vitest";
import {
  addMonths,
  dampedEtsForecast,
  forecastSeries,
  reportingLagMonths,
  seasonalIndices,
  Z80,
} from "../../src/lib/live/forecast";

describe("live damped ETS forecast", () => {
  it("keeps a constant series flat with zero-width intervals (known answer)", () => {
    const result = dampedEtsForecast([100, 100, 100, 100], {
      horizon: 3,
      alpha: 0.3,
      beta: 0.1,
      phi: 0.9,
      lastPeriod: "2026-01",
      asOf: "2026-04-15T00:00:00.000Z",
    });
    expect(result.model).toBe("damped-ets-additive-trend");
    expect(result.params).toEqual({ alpha: 0.3, beta: 0.1, phi: 0.9 });
    expect(result.sigma).toBe(0);
    expect(result.reportingLagMonths).toBe(3);
    expect(result.points.map((point) => point.period)).toEqual(["2026-02", "2026-03", "2026-04"]);
    for (const point of result.points) {
      expect(point.mean).toBe(100);
      expect(point.lower80).toBe(100);
      expect(point.upper80).toBe(100);
      expect(point.clampedAtZero).toBe(false);
    }
  });

  it("flags points whose 80% lower bound is clamped at zero", () => {
    const result = dampedEtsForecast([10, 0, 10, 0, 10, 0, 10, 0], {
      horizon: 12,
      alpha: 0.9,
      beta: 0.2,
      phi: 0.8,
    });
    const clamped = result.points.filter((point) => point.clampedAtZero);
    expect(clamped.length).toBeGreaterThan(0);
    for (const point of clamped) expect(point.lower80).toBe(0);
    for (const point of result.points.filter((entry) => !entry.clampedAtZero)) {
      expect(point.lower80).toBeGreaterThan(0);
    }
  });

  it("rejects a lastPeriod after the as-of month (negative reporting lag)", () => {
    expect(() => reportingLagMonths("2027-01", "2026-12-20T00:00:00.000Z")).toThrow(RangeError);
    expect(() =>
      dampedEtsForecast([1, 2, 3], { lastPeriod: "2027-01", asOf: "2026-12-20T00:00:00.000Z" }),
    ).toThrow(RangeError);
  });

  it("matches hand-computed damped Holt values on a linear series (known answer)", () => {
    // y = [10, 20, 30, 40], alpha=0.5, beta=0.5, phi=0.8; l0=10, b0=10.
    // t=1: fitted 18, e 2;      l 19,   b 9
    // t=2: fitted 26.2, e 3.8;  l 28.1, b 9.1
    // t=3: fitted 35.38, e 4.62; l 37.69, b 9.59
    // SSE = 4 + 14.44 + 21.3444 = 39.7844; sigma = sqrt(SSE / (n-3)) = 6.307487...
    const sigma = Math.sqrt(39.7844);
    const result = dampedEtsForecast([10, 20, 30, 40], {
      horizon: 2,
      alpha: 0.5,
      beta: 0.5,
      phi: 0.8,
    });
    expect(result.sigma).toBeCloseTo(sigma, 10);
    expect(result.points).toHaveLength(2);
    const h1 = 37.69 + 0.8 * 9.59; // 45.362
    const h2 = 37.69 + (0.8 + 0.64) * 9.59; // 51.4996
    expect(result.points[0].mean).toBeCloseTo(h1, 10);
    expect(result.points[1].mean).toBeCloseTo(h2, 10);
    // c0 = 1; c1 = alpha + phi*beta = 0.9; variance factors 1 and 1 + 0.81.
    expect(result.points[0].upper80 - result.points[0].mean).toBeCloseTo(Z80 * sigma, 10);
    expect(result.points[1].upper80 - result.points[1].mean).toBeCloseTo(Z80 * sigma * Math.sqrt(1.81), 10);
    expect(result.points[0].mean - result.points[0].lower80).toBeCloseTo(Z80 * sigma, 10);
    expect(result.points[0].lower80).toBeLessThan(result.points[0].mean);
    expect(result.points[0].upper80).toBeGreaterThan(result.points[0].mean);
  });

  it("recovers a fixed additive seasonal pattern with period 4 (known answer)", () => {
    const pattern = [100, 110, 100, 90];
    const values = Array.from({ length: 24 }, (_, t) => pattern[t % 4]);
    expect(seasonalIndices(values, 4).map((value) => Math.round(value * 1e9) / 1e9)).toEqual([0, 10, 0, -10]);
    const result = dampedEtsForecast(values, { horizon: 4, seasonLength: 4 });
    expect(result.model).toBe("damped-ets-additive-trend-seasonal");
    expect(result.seasonLength).toBe(4);
    expect(result.sigma).toBeCloseTo(0, 10);
    const expected = [100, 110, 100, 90];
    result.points.forEach((point, index) => {
      expect(point.mean).toBeCloseTo(expected[index], 8);
    });
  });

  it("ignores seasonality when fewer than two full seasons are available", () => {
    const result = dampedEtsForecast([100, 110, 100, 90, 100, 110], { horizon: 2, seasonLength: 12 });
    expect(result.model).toBe("damped-ets-additive-trend");
    expect(result.seasonLength).toBeNull();
  });

  it("grid-searches parameters deterministically and produces a valid 12-month 80% fan", () => {
    const values = [10, 20, 30, 40, 50];
    const opts = { horizon: 12, lastPeriod: "2026-03", asOf: "2026-12-20T00:00:00.000Z" } as const;
    const first = dampedEtsForecast(values, opts);
    const second = dampedEtsForecast(values, opts);
    expect(second).toEqual(first);
    expect(first.params.alpha).toBeGreaterThan(0);
    expect(first.params.alpha).toBeLessThanOrEqual(1);
    expect(first.params.beta).toBeGreaterThanOrEqual(0);
    expect(first.params.phi).toBeGreaterThan(0);
    expect(first.params.phi).toBeLessThan(1);
    expect(first.horizon).toBe(12);
    expect(first.lastPeriod).toBe("2026-03");
    expect(first.reportingLagMonths).toBe(9);
    expect(first.asOf).toBe("2026-12-20T00:00:00.000Z");
    expect(first.level).toBe(80);
    expect(first.points).toHaveLength(12);
    expect(first.points[0].period).toBe("2026-04");
    expect(first.points[11].period).toBe("2027-03");
    expect(first.points[0].mean).toBeGreaterThan(50);
    for (const point of first.points) {
      expect(Number.isFinite(point.mean)).toBe(true);
      expect(point.lower80).toBeGreaterThanOrEqual(0);
      expect(point.lower80).toBeLessThanOrEqual(point.mean);
      expect(point.upper80).toBeGreaterThanOrEqual(point.mean);
    }
    // Interval width is non-decreasing with horizon for a fixed sigma.
    expect(first.points[11].upper80 - first.points[11].lower80).toBeGreaterThan(first.points[0].upper80 - first.points[0].lower80);
  });

  it("forecasts a labelled monthly series and reports the lag", () => {
    const series = [
      { period: "2026-03", value: 7 },
      { period: "2026-01", value: 5 },
      { period: "2026-02", value: 6 },
    ];
    const result = forecastSeries(series, { horizon: 2, asOf: "2026-06-15T00:00:00.000Z" });
    expect(result.lastPeriod).toBe("2026-03");
    expect(result.reportingLagMonths).toBe(3);
    expect(result.points.map((point) => point.period)).toEqual(["2026-04", "2026-05"]);
    expect(result.points[0].mean).toBeGreaterThan(7);
  });

  it("computes month arithmetic and reporting lag", () => {
    expect(addMonths("2026-10", 1)).toBe("2026-11");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -2)).toBe("2025-11");
    expect(reportingLagMonths("2026-10", "2026-12-20T00:00:00.000Z")).toBe(2);
    expect(reportingLagMonths("2026-03", "2026-12-20T00:00:00.000Z")).toBe(9);
    expect(reportingLagMonths("2026-12", "2026-12-20T00:00:00.000Z")).toBe(0);
  });

  it("clamps the horizon to a sane range", () => {
    expect(dampedEtsForecast([1, 2, 3], { horizon: 0 }).horizon).toBe(1);
    expect(dampedEtsForecast([1, 2, 3], { horizon: 999 }).horizon).toBe(120);
    expect(dampedEtsForecast([1, 2, 3], { horizon: Number.NaN }).horizon).toBe(12);
  });

  it("throws on invalid input or parameters", () => {
    expect(() => dampedEtsForecast([1])).toThrow(TypeError);
    expect(() => dampedEtsForecast([1, Number.NaN])).toThrow(TypeError);
    expect(() => dampedEtsForecast([1, 2, 3], { alpha: 0 })).toThrow(RangeError);
    expect(() => dampedEtsForecast([1, 2, 3], { beta: 1.5 })).toThrow(RangeError);
    expect(() => dampedEtsForecast([1, 2, 3], { phi: 1.2 })).toThrow(RangeError);
    expect(() => dampedEtsForecast([1, 2, 3], { lastPeriod: "2026-13" })).toThrow(RangeError);
    expect(() => dampedEtsForecast([1, 2, 3], { asOf: "not-a-date" })).toThrow(RangeError);
    expect(() => forecastSeries([{ period: "2026-01", value: 1 }])).toThrow(TypeError);
    expect(() => addMonths("2026-1", 1)).toThrow(RangeError);
  });
});
