// Sentence templates for the research evidence pane. They only arrange text the reader supplied;
// the open review question and every reason stay in the reader's words.
import { tr } from "../../lib/state.svelte.ts";
import type { Key } from "../../lib/i18n.ts";
import type { Label, Scope, Status } from "../../lib/research/index.ts";
import type { Cause, Question } from "./model.ts";

const LABEL_KEYS: Record<Label, Key> = {
  observed: "lblObserved", forecast: "lblForecast", scenario: "lblScenario", "human-pending": "lblHumanPending", UNVERIFIED: "lblUnverified",
};
const STATUS_KEYS: Record<Exclude<Status, null>, Key> = { BLOCKED: "stBlocked", NOT_RUN: "stNotRun", EXCLUDED: "stExcluded" };

/** Translation key of one evidence label. A label outside the contract reads as unverified. */
export function labelKey(label: Label): Key {
  return LABEL_KEYS[label] ?? LABEL_KEYS.UNVERIFIED;
}

export function statusKey(status: Exclude<Status, null>): Key {
  return STATUS_KEYS[status] ?? STATUS_KEYS.NOT_RUN;
}

export function groupTitle(scope: Scope | null, kind: "general" | "case" | "unknown"): string {
  if (!scope || kind === "unknown") return tr("rpNoScope");
  return kind === "case" ? tr("rpCaseGroup", { endpoint: scope.endpoint }) : tr("rpGeneralGroup", { endpoint: scope.endpoint });
}

export function causeText(cause: Cause | null): string {
  switch (cause) {
    case "stale": return tr("rpCauseStale");
    case "england-forecast": return tr("rpCauseEngland");
    case "unverified": return tr("rpCauseUnverified");
    case "no-support": return tr("rpCauseNoSupport");
    default: return tr("rpCauseNoValue");
  }
}

/** The blocker or open review of one group in words, with the reader's reason when there is one. */
export function questionText(question: Question): string {
  if (question.kind === "none") return tr("rpNoQuestion");
  if (question.kind === "review") return tr("rpReviewQuestion", { text: question.text ?? "" });
  const ask = tr("rpBlockerQuestion", { item: question.item?.field.id ?? "" });
  return question.text ? `${ask} ${question.text}` : `${ask} ${causeText(question.cause)}`;
}
