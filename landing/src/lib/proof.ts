// Head-to-head proof figures are derived from the app's typed summary at build time.
// Nothing on this page hard-codes a measured count: the static HTML numbers are checked
// against these values by tests/proof.test.ts.
import { H2H_SUMMARY } from "../../../app/src/lib/compare/h2hSummary";

const DISPLAY_NAMES: Record<string, string> = {
  "openai/gpt-6.3-astra": "GPT-6.3 Astra",
  "anthropic/claude-sonnet-5.5": "Claude Sonnet 5.5",
};

export function modelLabel(model: string): string {
  return DISPLAY_NAMES[model] ?? model;
}

export interface ChatbotProofRow {
  model: string;
  label: string;
  callsAnswered: number;
  patentsStated: number;
  patentsMatched: number;
  trialsStated: number;
  trialsMatched: number;
  andaStated: number;
  andaMatched: number;
  andaAnswered: number;
}

export interface ProofFigures {
  drugs: number;
  patentsReturned: number;
  trialsReturned: number;
  andaHoldersReturned: number;
  models: ChatbotProofRow[];
}

export function deriveProofFigures(): ProofFigures {
  return {
    drugs: H2H_SUMMARY.groundTruth.drugs,
    patentsReturned: H2H_SUMMARY.groundTruth.patents,
    trialsReturned: H2H_SUMMARY.groundTruth.recruitingTrials,
    andaHoldersReturned: H2H_SUMMARY.groundTruth.andaHolders,
    models: H2H_SUMMARY.perModel.map((m) => ({
      model: m.model,
      label: modelLabel(m.model),
      callsAnswered: m.callsCompleted,
      patentsStated: m.patents.statedUnique,
      patentsMatched: m.patents.matchedOrCorrect,
      trialsStated: m.recruitingTrials.statedUnique,
      trialsMatched: m.recruitingTrials.matchedOrCorrect,
      andaStated: m.andaHolders.statedUnique,
      andaMatched: m.andaHolders.matchedOrCorrect,
      andaAnswered: m.andaHolders.answered,
    })),
  };
}

export const PROOF: ProofFigures = deriveProofFigures();

export const EVIDENCE_URL =
  "https://github.com/siriponsri/market-window/blob/product/live-1/docs/evidence/H2H-CHATBOT-RESULTS.md";
