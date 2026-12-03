// View-model for the research evidence pane. Pure functions over the frozen mw-research/1.0.0 wire
// types (app/src/lib/research). Nothing here computes statistics, ranks, re-pins or fills a value.
// The only decisions are which values to withhold and how the supplied text is grouped.

import { RESEARCH_VERSION, type Field, type Pane, type Scope, type SpecHeader, type Status, type Trace } from "../../lib/research/index.ts";

/** Why the screen withholds a value that the reader did not already return as null. */
export type Cause = "stale" | "england-forecast" | "unverified" | "no-support" | "no-value";

export type Item = {
  field: Field;
  scope: Scope | null;
  /** general, case, or unknown when the scope ID does not resolve. */
  kind: "general" | "case" | "unknown";
  trace: Trace | null;
  withheld: boolean;
  /** Null when the value is shown. */
  cause: Cause | null;
  /** The reader's reason, when it gave one. Source text, never rewritten. */
  reason: string | null;
  /** A forecast whose scope geography names England. */
  englandForecast: boolean;
  /** The scope carries both required phrases (current release, community dispensing). */
  englandQualified: boolean;
};

export type Question = {
  kind: "review" | "blocker" | "none";
  text: string | null;
  cause: Cause | null;
  owner: string | null;
  item: Item | null;
};

export type Group = { scope: Scope | null; kind: "general" | "case" | "unknown"; items: Item[]; question: Question };

export type Action = Question & { kind: "review" | "blocker" };

export type View = { pane: Pane; stale: boolean; header: SpecHeader | null; groups: Group[]; items: Item[] };

const ENGLAND = /\bengland\b/i;
const REQUIRED = [/current[-_ ]?release/i, /community[-_ ]?dispensing/i];
const hasValue = (field: Field): boolean => field.value !== null && field.value !== undefined;

/** The scope text that a reader supplies must name both parts before an England forecast is shown. */
export function englandForecastQualified(scope: Scope): boolean {
  const text = [scope.endpoint, scope.eventPeriod, scope.exposure, scope.limitation].filter(Boolean).join(" ");
  return REQUIRED.every((pattern) => pattern.test(text));
}

export function itemOf(pane: Pane, field: Field, scopes: Map<string, Scope>, traces: Map<string, Trace>): Item {
  const scope = scopes.get(field.scopeId) ?? null;
  const trace = traces.get(field.traceId) ?? null;
  const geography = scope?.geography ?? null;
  const englandForecast = field.label === "forecast" && geography !== null && ENGLAND.test(geography);
  const englandQualified = englandForecast && scope !== null && englandForecastQualified(scope);
  let cause: Cause | null = null;
  if (field.originalState === "STALE" || scope?.exposure === "STALE" || (pane.bindingState === "STALE" && scope?.kind === "case")) {
    cause = "stale";
  } else if (englandForecast && !englandQualified) {
    cause = "england-forecast";
  } else if (field.label === "UNVERIFIED" && hasValue(field)) {
    cause = "unverified";
  } else if (hasValue(field) && (!trace || !trace.source || !trace.receipt)) {
    cause = "no-support";
  } else if (!hasValue(field)) {
    cause = "no-value";
  }
  const withheld = !hasValue(field) || cause !== null;
  return {
    field, scope, kind: scope?.kind ?? "unknown", trace, withheld,
    cause: withheld ? cause : null,
    reason: field.reason ?? trace?.reason ?? null,
    englandForecast, englandQualified,
  };
}

/** A withheld England forecast: its label reads as withheld, never as Forecast. */
export function isWithheldForecast(item: Item): boolean {
  return item.withheld && item.cause === "england-forecast";
}

function questionOf(items: Item[]): Question {
  const review = items.find((i) => i.field.label === "human-pending" && !i.withheld && typeof i.field.value === "string" && i.field.value.length > 0);
  if (review) return { kind: "review", text: review.field.value as string, cause: null, owner: review.field.owner, item: review };
  const blocker = items.find((i) => i.withheld);
  if (blocker) return { kind: "blocker", text: blocker.reason, cause: blocker.cause ?? "no-value", owner: blocker.field.owner, item: blocker };
  return { kind: "none", text: null, cause: null, owner: null, item: null };
}

export function paneView(pane: Pane): View {
  const scopes = new Map((pane.scopes ?? []).map((s) => [s.id, s]));
  const traces = new Map((pane.traces ?? []).map((t) => [t.id, t]));
  const stale = pane.bindingState === "STALE";
  const items = (pane.fields ?? []).map((field) => itemOf(pane, field, scopes, traces));
  const groups: Group[] = [];
  const byScope = new Map<string, Group>();
  for (const item of items) {
    let group = byScope.get(item.field.scopeId);
    if (!group) {
      group = { scope: item.scope, kind: item.kind, items: [], question: { kind: "none", text: null, cause: null, owner: null, item: null } };
      byScope.set(item.field.scopeId, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  for (const group of groups) group.question = questionOf(group.items);
  // A stale response never shows the current header, even if a reader supplies one.
  return { pane, stale, header: stale ? null : pane.header ?? null, groups, items };
}

/** At most three actions: open reviews first, then blockers, each item once. */
export function actionsOf(groups: Group[], limit = 3): Action[] {
  const out: Action[] = [];
  for (const kind of ["review", "blocker"] as const) {
    for (const group of groups) {
      for (const item of group.items) {
        if (out.length >= limit) return out;
        const open = kind === "review"
          ? !item.withheld && item.field.label === "human-pending" && typeof item.field.value === "string" && item.field.value.length > 0
          : item.withheld;
        if (open) out.push({ kind, text: kind === "review" ? (item.field.value as string | null) : item.reason, cause: item.withheld ? item.cause ?? "no-value" : null, owner: item.field.owner, item });
      }
    }
  }
  return out;
}

/** Number of a trace in the pane's own list, for the inline citation. Null when the trace is missing. */
export function traceNumber(pane: Pane, traceId: string): number | null {
  const index = pane.traces?.findIndex((t) => t.id === traceId) ?? -1;
  return index < 0 ? null : index + 1;
}

export function formatValue(value: string | number | boolean, yes: string, no: string): string {
  if (typeof value === "number") return new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(value);
  if (typeof value === "boolean") return value ? yes : no;
  return value;
}

export const isStatus = (value: string | null): value is Status => value === "BLOCKED" || value === "NOT_RUN" || value === "EXCLUDED";

/** What the screen shows when a reader is wired but returns no readable edition. */
export const NO_EDITION: Pane = {
  version: RESEARCH_VERSION, edition: null, state: "unavailable", header: null, bindingState: "general",
  fields: [], scopes: [], traces: [],
};
