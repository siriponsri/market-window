// Opt-in live smoke test. Skipped unless MW_LIVE_SMOKE=1.
// Hits every public endpoint for metformin and apixaban and logs latency.
// Run: MW_LIVE_SMOKE=1 npx vitest run tests/live/smoke.test.ts --reporter=verbose

import { beforeEach, describe, expect, it } from "vitest";
import { resetFetcher } from "../../src/lib/live/fetcher";
import { resolveIngredient } from "../../src/lib/live/rxnav";
import { fetchDrugsFda, fetchNdc, fetchOrangeBook } from "../../src/lib/live/openfda";
import { fetchTrials } from "../../src/lib/live/trials";
import { fetchScmd } from "../../src/lib/live/nhs";
import { forecastSeries } from "../../src/lib/live/forecast";

const live = process.env.MW_LIVE_SMOKE === "1" ? describe : describe.skip;
const DRUGS = ["metformin", "apixaban"] as const;

live("live smoke: real public endpoints", () => {
  beforeEach(() => {
    resetFetcher();
  });

  for (const drug of DRUGS) {
    it(
      `RxNav normalises ${drug}`,
      async () => {
        const t0 = Date.now();
        const envelope = await resolveIngredient(drug);
        const ms = Date.now() - t0;
        console.log(`[smoke] RxNav | ${drug} | ${ms}ms | ${envelope.error ?? "ok"}`);
        expect(envelope.error, `RxNav ${drug}: ${envelope.error} (HTTP ${envelope.status ?? "n/a"})`).toBeUndefined();
        expect(envelope.data?.ingredient?.name).toBe(drug);
        expect(envelope.data?.ingredient?.rxcui).toMatch(/^\d+$/);
        expect((envelope.data?.candidates.length ?? 0) > 0).toBe(true);
      },
      30_000,
    );

    it(
      `openFDA Drugs@FDA, NDC and Orange Book return data for ${drug}`,
      async () => {
        const drugsFdaStart = Date.now();
        const drugsFda = await fetchDrugsFda(drug);
        console.log(
          `[smoke] openFDA Drugs@FDA | ${drug} | ${Date.now() - drugsFdaStart}ms | ${drugsFda.error ?? `ok (${drugsFda.data?.results.length ?? 0}/${drugsFda.data?.total ?? 0})`}`,
        );
        expect(drugsFda.error, `Drugs@FDA ${drug}: ${drugsFda.error} (HTTP ${drugsFda.status ?? "n/a"})`).toBeUndefined();
        expect((drugsFda.data?.results.length ?? 0) > 0).toBe(true);

        const ndcStart = Date.now();
        const ndc = await fetchNdc(drug);
        console.log(
          `[smoke] openFDA NDC | ${drug} | ${Date.now() - ndcStart}ms | ${ndc.error ?? `ok (${ndc.data?.results.length ?? 0}/${ndc.data?.total ?? 0})`}`,
        );
        expect(ndc.error, `NDC ${drug}: ${ndc.error} (HTTP ${ndc.status ?? "n/a"})`).toBeUndefined();
        expect((ndc.data?.results.length ?? 0) > 0).toBe(true);

        const orangeStart = Date.now();
        const orange = await fetchOrangeBook(drug);
        console.log(
          `[smoke] openFDA Orange Book | ${drug} | ${Date.now() - orangeStart}ms | ${orange.error ?? `ok (${orange.data?.results.length ?? 0}/${orange.data?.total ?? 0})`}`,
        );
        expect(orange.error, `Orange Book ${drug}: ${orange.error} (HTTP ${orange.status ?? "n/a"})`).toBeUndefined();
        expect((orange.data?.results.length ?? 0) > 0).toBe(true);
      },
      60_000,
    );

    it(
      `ClinicalTrials.gov returns studies for ${drug}`,
      async () => {
        const t0 = Date.now();
        const envelope = await fetchTrials(drug);
        console.log(
          `[smoke] ClinicalTrials.gov | ${drug} | ${Date.now() - t0}ms | ${envelope.error ?? `ok (${envelope.data?.studies.length ?? 0}/${envelope.data?.total ?? 0})`}`,
        );
        expect(envelope.error, `ClinicalTrials.gov ${drug}: ${envelope.error} (HTTP ${envelope.status ?? "n/a"})`).toBeUndefined();
        expect((envelope.data?.studies.length ?? 0) > 0).toBe(true);
        expect((envelope.data?.total ?? 0) >= (envelope.data?.studies.length ?? 0)).toBe(true);
      },
      30_000,
    );

    it(
      `NHS SCMD returns monthly issues and a forecast for ${drug}`,
      async () => {
        const t0 = Date.now();
        const envelope = await fetchScmd(drug, { monthsBack: 12, concurrency: 4 });
        const ms = Date.now() - t0;
        console.log(
          `[smoke] NHS SCMD | ${drug} | ${ms}ms | ${envelope.error ?? `ok (latest ${envelope.data?.latestPeriod}, provisional=${envelope.data?.isProvisional}, vmps=${envelope.data?.vmps.length ?? 0}, months=${envelope.data?.months.length ?? 0})`}`,
        );
        expect(envelope.error, `NHS SCMD ${drug}: ${envelope.error} (HTTP ${envelope.status ?? "n/a"})`).toBeUndefined();
        expect(envelope.data).not.toBeNull();
        expect(envelope.data?.latestPeriod).toMatch(/^\d{4}-\d{2}$/);
        expect((envelope.data?.vmps.length ?? 0) > 0).toBe(true);
        const series = envelope.data?.vmps[0]?.series ?? [];
        expect(series.length).toBeGreaterThan(0);
        if (series.length >= 2) {
          const forecast = forecastSeries(series, { horizon: 6 });
          console.log(
            `[smoke] Forecast (${envelope.data?.vmps[0]?.name}) | ${drug} | ok (model=${forecast.model}, horizon=${forecast.horizon}, lag=${forecast.reportingLagMonths})`,
          );
          expect(forecast.points).toHaveLength(6);
          for (const point of forecast.points) {
            expect(Number.isFinite(point.mean)).toBe(true);
            expect(point.lower80).toBeLessThanOrEqual(point.mean);
            expect(point.upper80).toBeGreaterThanOrEqual(point.mean);
          }
        }
      },
      180_000,
    );
  }
});
