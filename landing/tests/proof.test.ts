import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { H2H_SUMMARY } from "../../app/src/lib/compare/h2hSummary";
import { EVIDENCE_URL, PROOF, deriveProofFigures, modelLabel } from "../src/lib/proof";
import { APP_ROUTE } from "../src/lib/routes";

const root = fileURLToPath(new URL("../", import.meta.url));
const landingHtml = readFileSync(`${root}index.html`, "utf8");

describe("proof figures come from the app summary, not from hand-typed HTML", () => {
  it("derives every displayed count from H2H_SUMMARY", () => {
    expect(PROOF).toEqual(deriveProofFigures());
    expect(PROOF.drugs).toBe(H2H_SUMMARY.groundTruth.drugs);
    expect(PROOF.patentsReturned).toBe(H2H_SUMMARY.groundTruth.patents);
    expect(PROOF.trialsReturned).toBe(H2H_SUMMARY.groundTruth.recruitingTrials);
    expect(PROOF.andaHoldersReturned).toBe(H2H_SUMMARY.groundTruth.andaHolders);
    expect(PROOF.models.map((m) => m.model)).toEqual(H2H_SUMMARY.models);

    // The frozen 20 December 2026 run: official record 132 / 183 / 229; chatbots 0 patents and 0 trials.
    expect(PROOF.patentsReturned).toBe(132);
    expect(PROOF.trialsReturned).toBe(183);
    expect(PROOF.andaHoldersReturned).toBe(229);
    for (const m of PROOF.models) {
      expect(m.patentsStated).toBe(0);
      expect(m.trialsStated).toBe(0);
    }
    const claude = PROOF.models.find((m) => m.model === "anthropic/claude-sonnet-5.5");
    expect(claude?.andaMatched).toBe(20);
    expect(claude?.andaStated).toBe(143);
  });

  it("has matching count-up islands in the static landing HTML for every derived figure", () => {
    const values = [...landingHtml.matchAll(/data-island="count"\s+data-value="(\d+)"/g)].map((m) => Number(m[1]));
    expect(values.length).toBeGreaterThan(0);
    const expected = new Set(
      [
        PROOF.drugs,
        PROOF.patentsReturned,
        PROOF.trialsReturned,
        PROOF.andaHoldersReturned,
        ...PROOF.models.flatMap((m) => [m.patentsStated, m.trialsStated, m.andaMatched, m.andaStated]),
      ].filter((n) => n > 0),
    );
    expect(new Set(values)).toEqual(expected);
    for (const value of expected) {
      expect(landingHtml).toMatch(new RegExp(`data-island="count" data-value="${value}"[^>]*>${value}<`));
    }
  });

  it("names each chatbot model from the summary and shows those names beside the official column", () => {
    const labels = PROOF.models.map((m) => m.label);
    expect(labels).toEqual(["GPT-6.3 Astra", "Claude Sonnet 5.5"]);
    expect(labels).toEqual(H2H_SUMMARY.models.map(modelLabel));
    for (const label of labels) {
      expect(landingHtml.split(label).length - 1).toBeGreaterThanOrEqual(2);
    }
  });

  it("links the evidence document on the run branch", () => {
    expect(EVIDENCE_URL).toBe("https://github.com/siriponsri/market-window/blob/product/live-1/docs/evidence/H2H-CHATBOT-RESULTS.md");
    expect(landingHtml).toContain(`href="${EVIDENCE_URL}"`);
    expect(landingHtml).toContain('rel="noopener noreferrer"');
  });
});

describe("public app entry", () => {
  it("sends every entry link straight to the app route, excluding the manual and sample drugs", () => {
    expect(APP_ROUTE).toBe("/app/");
    const entryHrefs = [...landingHtml.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/g)]
      .map((m) => m[1])
      .filter((href) => !href.startsWith("#") && !href.startsWith("https://") && href !== "/manual/" && href !== "/app/#/drug/U%3A53AXN4NNHX/" && !href.startsWith(APP_ROUTE + "#/live/"));
    expect(entryHrefs.length).toBeGreaterThan(0);
    expect(entryHrefs).toEqual(entryHrefs.map(() => APP_ROUTE));
  });

  it("labels the static entry in English", () => {
    expect(landingHtml).toContain(`href="${APP_ROUTE}"`);
    expect(landingHtml).toContain('data-i18n="cta.app">Open app');
    expect(landingHtml).toContain('data-i18n="footer.app">Open app');
  });
});
