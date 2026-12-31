import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deriveH2hSummary, H2H_SUMMARY, type H2hResultsJson } from "../../src/lib/compare/h2hSummary.ts";

describe("H2H summary drift guard", () => {
  const resultsUrl = new URL("../../../docs/evidence/H2H-CHATBOT-RESULTS.json", import.meta.url);
  const raw = JSON.parse(readFileSync(resultsUrl, "utf8")) as H2hResultsJson;
  const derived = deriveH2hSummary(raw);

  it("constant equals the values derived from the evidence JSON on disk", () => {
    expect(H2H_SUMMARY).toEqual(derived);
  });

  it("keeps the headline facts used by the page", () => {
    expect(H2H_SUMMARY.runDate).toBe("2026-12-20");
    expect(H2H_SUMMARY.openFdaExportDate).toBe("2026-12-18");
    expect(H2H_SUMMARY.models).toEqual(["openai/gpt-6.3-astra", "anthropic/claude-sonnet-5.5"]);
    expect(H2H_SUMMARY.drugs).toHaveLength(20);
    expect(H2H_SUMMARY.totalSpendUsd).toBeCloseTo(0.24072, 6);
    expect(H2H_SUMMARY.plannedCalls).toBe(40);
    expect(H2H_SUMMARY.completedCalls).toBe(40);
    expect(H2H_SUMMARY.groundTruth).toEqual({
      drugs: 20,
      patents: 132,
      andaHolders: 229,
      recruitingTrials: 183,
    });
  });

  it("has per-model per-list counts that agree with the JSON", () => {
    for (const model of H2H_SUMMARY.perModel) {
      const source = raw.model_results[model.model];
      expect(model.callsCompleted).toBe(source.calls_completed);
      expect(model.spendUsd).toBe(source.spend_usd);
      expect(model.patents).toMatchObject({
        answered: source.patents.drugs_answered,
        notAnswered: source.patents.drugs_not_answered,
        statedUnique: source.patents.stated_unique,
        matchedOrCorrect: source.patents.correct,
        precision: source.patents.precision,
        recall: source.patents.recall_against_truth_patents,
      });
      expect(model.andaHolders).toMatchObject({
        answered: source.anda_holders.drugs_answered,
        notAnswered: source.anda_holders.drugs_not_answered,
        statedUnique: source.anda_holders.stated_unique,
        matchedOrCorrect: source.anda_holders.matched,
        precision: source.anda_holders.precision,
        recall: source.anda_holders.recall_against_truth_holders,
      });
      expect(model.recruitingTrials).toMatchObject({
        answered: source.recruiting_trials.drugs_answered,
        notAnswered: source.recruiting_trials.drugs_not_answered,
        statedUnique: source.recruiting_trials.stated_unique,
        matchedOrCorrect: source.recruiting_trials.correct,
        precision: source.recruiting_trials.precision,
        recall: source.recruiting_trials.recall_against_truth_trials,
      });
    }
  });
});
