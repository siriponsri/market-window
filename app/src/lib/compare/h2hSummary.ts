// Typed summary of the frozen chatbot head-to-head (D122, LIVE-4).
// The constant below is derived from docs/evidence/H2H-CHATBOT-RESULTS.json.
// A unit test reads that JSON from disk and fails if this summary drifts from it,
// so the comparison page renders measured numbers without hard-coding them in markup.

export interface H2HListResult {
  /** Drugs for which the model gave a list (not "unknown" or empty). */
  answered: number;
  /** Drugs for which the model declined to answer or returned an empty list. */
  notAnswered: number;
  /** Unique stated items after within-drug deduplication. */
  statedUnique: number;
  /** Correct patents/trials, or matched ANDA holder names after declared normalisation. */
  matchedOrCorrect: number;
  /** Null when nothing was stated for that list. */
  precision: number | null;
  /** Recall against the ground-truth total for the 20 drugs. */
  recall: number;
}

export interface H2HModelSummary {
  model: string;
  callsCompleted: number;
  spendUsd: number;
  patents: H2HListResult;
  andaHolders: H2HListResult;
  recruitingTrials: H2HListResult;
}

export interface H2HSummary {
  /** UTC calendar date of the model run (`YYYY-MM-DD`). */
  runDate: string;
  runStartedAt: string;
  runFinishedAt: string;
  openFdaExportDate: string;
  models: string[];
  /** The 20 chosen ingredients in the frozen order. */
  drugs: string[];
  totalSpendUsd: number;
  plannedCalls: number;
  completedCalls: number;
  groundTruth: {
    drugs: number;
    patents: number;
    andaHolders: number;
    recruitingTrials: number;
  };
  perModel: H2HModelSummary[];
}

interface RawBaseList {
  drugs_answered: number;
  drugs_not_answered: number;
  stated_unique: number;
  precision: number | null;
}

interface RawPatentList extends RawBaseList {
  correct: number;
  wrong: number;
  fabricated: number;
  recall_against_truth_patents: number;
}

interface RawHolderList extends RawBaseList {
  matched: number;
  recall_against_truth_holders: number;
}

interface RawTrialList extends RawBaseList {
  correct: number;
  wrong: number;
  fabricated: number;
  recall_against_truth_trials: number;
}

export interface H2hResultsJson {
  run_timestamps: {
    truth_selection_time_utc?: string;
    run_started_at: string;
    run_finished_at: string;
    openfda_export_date: string;
  };
  models: string[];
  total_spend_usd: number;
  planned_calls: number;
  completed_calls: number;
  ground_truth_counts: {
    drugs: number;
    patents: number;
    anda_holders: number;
    recruiting_trials: number;
  };
  model_results: Record<
    string,
    {
      calls_completed: number;
      spend_usd: number;
      patents: RawPatentList;
      anda_holders: RawHolderList;
      recruiting_trials: RawTrialList;
    }
  >;
  per_drug: Array<{ ingredient: string }>;
}

function baseResult(list: RawBaseList, matchedOrCorrect: number, recall: number): H2HListResult {
  return {
    answered: list.drugs_answered,
    notAnswered: list.drugs_not_answered,
    statedUnique: list.stated_unique,
    matchedOrCorrect,
    precision: list.precision ?? null,
    recall,
  };
}

/** Derive the page summary from the evidence JSON. Used by the unit drift test. */
export function deriveH2hSummary(raw: H2hResultsJson): H2HSummary {
  const perModel: H2HModelSummary[] = raw.models.map((model) => {
    const result = raw.model_results[model];
    if (!result) throw new Error(`Missing model results for ${model}`);
    return {
      model,
      callsCompleted: result.calls_completed,
      spendUsd: result.spend_usd,
      patents: baseResult(result.patents, result.patents.correct, result.patents.recall_against_truth_patents),
      andaHolders: baseResult(result.anda_holders, result.anda_holders.matched, result.anda_holders.recall_against_truth_holders),
      recruitingTrials: baseResult(
        result.recruiting_trials,
        result.recruiting_trials.correct,
        result.recruiting_trials.recall_against_truth_trials,
      ),
    };
  });

  const drugs: string[] = [];
  for (const entry of raw.per_drug) {
    if (entry?.ingredient && !drugs.includes(entry.ingredient)) drugs.push(entry.ingredient);
  }

  return {
    runDate: raw.run_timestamps.run_started_at.slice(0, 10),
    runStartedAt: raw.run_timestamps.run_started_at,
    runFinishedAt: raw.run_timestamps.run_finished_at,
    openFdaExportDate: raw.run_timestamps.openfda_export_date,
    models: [...raw.models],
    drugs,
    totalSpendUsd: raw.total_spend_usd,
    plannedCalls: raw.planned_calls,
    completedCalls: raw.completed_calls,
    groundTruth: {
      drugs: raw.ground_truth_counts.drugs,
      patents: raw.ground_truth_counts.patents,
      andaHolders: raw.ground_truth_counts.anda_holders,
      recruitingTrials: raw.ground_truth_counts.recruiting_trials,
    },
    perModel,
  };
}

export const H2H_SUMMARY: H2HSummary = {
  runDate: "2026-12-20",
  runStartedAt: "2026-12-20T07:34:21Z",
  runFinishedAt: "2026-12-20T07:37:25Z",
  openFdaExportDate: "2026-12-18",
  models: ["openai/gpt-6.3-astra", "anthropic/claude-sonnet-5.5"],
  drugs: [
    "aliskiren hemifumarate",
    "ponatinib hydrochloride",
    "nevirapine",
    "deoxycholic acid",
    "azelastine hydrochloride",
    "rasagiline mesylate",
    "pitolisant hydrochloride",
    "enzalutamide",
    "nicotine polacrilex",
    "rocuronium bromide",
    "naloxone hydrochloride",
    "hydroxyurea",
    "vasopressin",
    "bortezomib",
    "fluticasone propionate",
    "levothyroxine sodium",
    "sorafenib tosylate",
    "brexpiprazole",
    "calcipotriene",
    "amphetamine",
  ],
  totalSpendUsd: 0.24072,
  plannedCalls: 40,
  completedCalls: 40,
  groundTruth: {
    drugs: 20,
    patents: 132,
    andaHolders: 229,
    recruitingTrials: 183,
  },
  perModel: [
    {
      model: "openai/gpt-6.3-astra",
      callsCompleted: 20,
      spendUsd: 0.098792,
      patents: { answered: 0, notAnswered: 20, statedUnique: 0, matchedOrCorrect: 0, precision: null, recall: 0 },
      andaHolders: { answered: 0, notAnswered: 20, statedUnique: 0, matchedOrCorrect: 0, precision: null, recall: 0 },
      recruitingTrials: { answered: 0, notAnswered: 20, statedUnique: 0, matchedOrCorrect: 0, precision: null, recall: 0 },
    },
    {
      model: "anthropic/claude-sonnet-5.5",
      callsCompleted: 20,
      spendUsd: 0.141928,
      patents: { answered: 0, notAnswered: 20, statedUnique: 0, matchedOrCorrect: 0, precision: null, recall: 0 },
      andaHolders: {
        answered: 14,
        notAnswered: 6,
        statedUnique: 143,
        matchedOrCorrect: 20,
        precision: 0.1399,
        recall: 0.0873,
      },
      recruitingTrials: { answered: 0, notAnswered: 20, statedUnique: 0, matchedOrCorrect: 0, precision: null, recall: 0 },
    },
  ],
};
