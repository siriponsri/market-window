// Monitor run pipeline: snapshot -> deterministic diff -> research -> writer ->
// validator -> KV report. No keys ever enter prompts, reports, logs or errors.

import {
  configuredProvider,
  LlmError,
  type ConfiguredProvider,
  type LlmProvider,
} from "../llm";
import { openRouterEstimate, WRITER_MAX_TOKENS } from "../llm/openrouter";
import type { KvStore, WorkerEnv } from "../types";
import { computeDiff } from "./diff";
import { KEY, bangkokDate, kvGetJson, kvPutJson, readLimits, redactSecrets } from "./kv";
import { callLedger, usdCharge, type Reservation } from "./ledger";
import type { MonitorReport, MonitorSnapshot, ReportSections, SnapshotDiff, WatchItem } from "./model";
import { fetchSnapshot } from "./snapshot";
import {
  getReport,
  listWatchItems,
  saveReport,
  saveLastRun,
  selectDueItems,
} from "./store";
import { parseWriterJson, validateWriterOutput } from "./validate";
import { writerView } from "./writer-view";

export interface RunDeps {
  fetchSnapshot?: (query: string, env: WorkerEnv, now: Date) => Promise<MonitorSnapshot>;
  /** Test injection: replace provider configuration with mock providers. */
  researchProvider?: ConfiguredProvider;
  writerProvider?: ConfiguredProvider;
  clock?: () => Date;
}

const EMPTY_SECTIONS = (): ReportSections => ({ marketTrend: [], patentTrend: [], summary: [], nextActions: [] });

export const WRITER_SYSTEM_PROMPT = [
  "You are a careful pharmaceutical market and patent trend analyst writing for a Thai audience.",
  "Return ONLY a JSON object with keys marketTrend, patentTrend, summary, nextActions.",
  "Each key is an array of items: { \"text\": Thai sentence(s), \"textEn\": English translation, \"sources\": [{ \"url\", \"label\", \"kind\": \"official\" | \"web\" }] }.",
  "Every item must cite at least one provided URL. Use kind official only for the official snapshot URLs listed, and kind web only for research URLs listed.",
  "Use numbers only when they appear in the provided snapshot, diff or research text. Copy them exactly, adding only thousands separators: do not round, add up, calculate a change, convert units or convert years to the Buddhist Era. Never invent a number, date, price, percentage or patent.",
  "Give the key figure with its period when the data has one. The NHS England figures cover hospitals only, not community pharmacies; say so. In Thai text call the snapshot ชุดข้อมูล, and use an English term only when it has no common Thai word. If evidence is missing, say so in words without numbers. Put all URLs in sources, never in the narrative. Write two or three items per key, most important first, and at most two short sentences per item and language. Do not use em dashes.",
].join(" ");

export function researchQueryFor(ingredient: string, now: Date): string {
  return [
    `Today is ${bangkokDate(now)}.`,
    `Find recent market and patent developments for the active ingredient "${ingredient}".`,
    "Cover generic launches, patent litigation or expiry news, pricing or reimbursement changes, and Thailand or ASEAN market news.",
    "Cite the sources you used.",
  ].join(" ");
}

export function writerUserPrompt(ingredient: string, snapshot: MonitorSnapshot, diff: SnapshotDiff, researchText: string, researchSources: Array<{ url: string; title: string }>): string {
  const official = snapshot.officialSources.map((source) => `- [official] ${source.label}: ${source.url}`).join("\n");
  const web = researchSources.map((source) => `- [web] ${source.title}: ${source.url}`).join("\n");
  return [
    `Ingredient: ${ingredient}`,
    "",
    "Official data snapshot (JSON, bounded):",
    JSON.stringify(writerView(snapshot)).slice(0, 18_000),
    "",
    "Deterministic changes since the previous snapshot (JSON, bounded):",
    JSON.stringify(diff).slice(0, 8_000),
    "",
    "Web research text (bounded):",
    researchText.slice(0, 8_000),
    "",
    "Official source URLs you may cite (kind official):",
    official || "(none)",
    "",
    "Research source URLs you may cite (kind web):",
    web || "(none)",
    "",
    "Write the JSON report now in Thai with English companion text.",
  ].join("\n");
}

function emptySnapshot(query: string, now: Date): MonitorSnapshot {
  return {
    fetchedAt: now.toISOString(),
    query,
    orangeBook: null,
    trials: null,
    nhs: null,
    egp: null,
    thaiPrice: [],
    officialSources: [],
    errors: [],
  };
}

function providerUse(configured: ConfiguredProvider, env: WorkerEnv): { provider: string; model: string } {
  return { provider: configured.providerId, model: redactSecrets(configured.model, env) };
}

function skipReport(
  item: WatchItem,
  date: string,
  now: Date,
  reason: string,
  providers: MonitorReport["providers"],
  previous: MonitorSnapshot | null,
): MonitorReport {
  const snapshot = emptySnapshot(item.ingredient, now);
  return {
    id: item.id,
    ingredient: item.ingredient,
    date,
    generatedAt: now.toISOString(),
    providers,
    callCount: 0,
    droppedCount: 0,
    skipped: true,
    skipReason: reason,
    sections: EMPTY_SECTIONS(),
    diff: computeDiff(previous, snapshot, now),
    snapshotFetchedAt: null,
    errors: [],
  };
}

export interface RunOutcome {
  report: MonitorReport;
  item: WatchItem;
}

async function resolveProviders(env: WorkerEnv, deps: RunDeps): Promise<
  | { ok: true; research: ConfiguredProvider; writer: ConfiguredProvider }
  | { ok: false; reason: string; research: MonitorReport["providers"]["research"]; writer: MonitorReport["providers"]["writer"] }
> {
  let research: ConfiguredProvider | null = deps.researchProvider ?? null;
  let writer: ConfiguredProvider | null = deps.writerProvider ?? null;
  let researchUse: MonitorReport["providers"]["research"] = research ? providerUse(research, env) : null;
  let writerUse: MonitorReport["providers"]["writer"] = writer ? providerUse(writer, env) : null;
  let failure: string | null = null;
  if (!research) {
    try {
      research = configuredProvider("research", env);
      researchUse = providerUse(research, env);
    } catch (error) {
      failure = error instanceof LlmError ? error.code.toLowerCase() : "research_provider_error";
    }
  }
  if (!writer) {
    try {
      writer = configuredProvider("writer", env);
      writerUse = providerUse(writer, env);
    } catch (error) {
      failure = failure ?? (error instanceof LlmError ? error.code.toLowerCase() : "writer_provider_error");
    }
  }
  if (!research || !writer) {
    return { ok: false, reason: failure ?? "provider_not_configured", research: researchUse, writer: writerUse };
  }
  return { ok: true, research, writer };
}

export async function runMonitorItem(
  env: WorkerEnv,
  kv: KvStore,
  item: WatchItem,
  now: Date = new Date(),
  deps: RunDeps = {},
): Promise<RunOutcome> {
  const limits = readLimits(env);
  const date = bangkokDate(now);
  const stored = await getReport(kv, item.id, date);
  if (stored) return { report: stored, item };
  const previous = await kvGetJson<MonitorSnapshot>(kv, KEY.snapshot(item.id));
  const providersInfo: MonitorReport["providers"] = { research: null, writer: null };

  const resolved = await resolveProviders(env, deps);
  if (!resolved.ok) {
    const report = skipReport(item, date, now, resolved.reason, { research: resolved.research, writer: resolved.writer }, previous);
    await saveReport(kv, report);
    return { report, item };
  }
  const { research, writer } = resolved;
  const mocked = Boolean(deps.researchProvider && deps.writerProvider);
  if (env.MONITOR_PAID_RUNS_ENABLED !== "true" && !mocked) {
    const report = skipReport(item, date, now, "paid_runs_disabled", providersInfo, previous);
    await saveReport(kv, report);
    return { report, item };
  }
  providersInfo.research = providerUse(research, env);
  providersInfo.writer = providerUse(writer, env);
  const dispatchDate = () => bangkokDate(deps.clock?.() ?? (mocked ? now : new Date()));
  const dateChanged = () => skipReport(item, date, now, "reservation_date_changed", providersInfo, previous);
  if (dispatchDate() !== date) return { report: dateChanged(), item };

  const estimate = (provider: ConfiguredProvider, researchStep: boolean) => {
    if (provider.providerId === "typhoon") return 0;
    return provider.providerId === "openrouter" ? openRouterEstimate(provider.model, researchStep) : null;
  };
  const researchEstimate = estimate(research, true);
  const writerEstimate = estimate(writer, false);
  if (researchEstimate === null || writerEstimate === null) {
    return { report: skipReport(item, date, now, "unknown_cost_estimate", providersInfo, previous), item };
  }
  let reservation: Reservation;
  try {
    reservation = await callLedger(env, {
      action: "reserve", date, id: item.id, estimates: [researchEstimate, writerEstimate],
    });
  } catch {
    return { report: skipReport(item, date, now, "ledger_unavailable", providersInfo, previous), item };
  }
  if (reservation !== "reserved") {
    const report = skipReport(item, date, now, reservation, providersInfo, previous);
    if (reservation === "llm_call_cap_reached") {
      report.errors = [`Daily LLM call cap of ${limits.maxLlmCallsPerDay} reached; item skipped for ${date}.`];
      await saveReport(kv, report);
    }
    return { report, item };
  }
  const settle = async (step: 0 | 1, estimate: number, cost: number | undefined): Promise<void> => {
    if (estimate === 0 || cost === undefined) return;
    const charge = usdCharge(cost);
    if (!Number.isSafeInteger(charge) || charge < 0 || (cost > 0 && charge === 0)) {
      throw new Error("Invalid reported cost");
    }
    const result = await callLedger(env, { action: "settle", date, id: item.id, step, cost: charge });
    if (result !== "settled") throw new Error("Monitor spending ledger stopped paid calls");
  };

  const snapshotFetcher = deps.fetchSnapshot ?? fetchSnapshot;
  let snapshot: MonitorSnapshot;
  try {
    snapshot = await snapshotFetcher(item.ingredient, env, now);
    snapshot.errors = snapshot.errors.map((error) => redactSecrets(error, env));
  } catch (error) {
    const report = skipReport(item, date, now, "snapshot_failed", providersInfo, previous);
    report.errors = [redactSecrets(error instanceof Error ? error.message : String(error), env)];
    await saveReport(kv, report);
    return { report, item };
  }
  const diff = computeDiff(previous, snapshot, now);
  let callCount = 0;

  // Research step.
  let researchText = "";
  let researchSources: Array<{ url: string; title: string }> = [];
  try {
    const researchFn = research.provider.research;
    if (typeof researchFn !== "function") {
      throw new LlmError(research.providerId, "LLM_NO_WEB_SEARCH", "research provider has no web search");
    }
    if (dispatchDate() !== date) return { report: dateChanged(), item };
    let cost: number | undefined;
    callCount += 1;
    const result = await researchFn({
      query: researchQueryFor(item.ingredient, now), maxSources: 6, onCost: (usd) => { cost = usd; },
    });
    await settle(0, researchEstimate, cost);
    researchSources = result.sources
      .filter((source) => redactSecrets(source.url, env) === source.url)
      .map((source) => ({ ...source, title: redactSecrets(source.title, env) }));
    researchText = researchSources.length ? redactSecrets(result.text, env) : "";
  } catch (error) {
    const code = error instanceof LlmError ? error.code : "LLM_ERROR";
    const report = skipReport(item, date, now, `research_failed:${code}`, providersInfo, previous);
    report.callCount = callCount;
    report.diff = diff;
    report.snapshotFetchedAt = snapshot.fetchedAt;
    report.errors = [...snapshot.errors, `Research step failed (${code}).`];
    await kvPutJson(kv, KEY.snapshot(item.id), snapshot, limits.ttlDays * 24 * 60 * 60);
    await saveReport(kv, report);
    return { report, item };
  }

  // Writer step.
  if (dispatchDate() !== date) {
    const report = dateChanged();
    report.callCount = callCount;
    await saveReport(kv, report);
    return { report, item };
  }
  let writerText: string;
  try {
    let cost: number | undefined;
    const prompt = redactSecrets(writerUserPrompt(item.ingredient, snapshot, diff, researchText, researchSources), env);
    callCount += 1;
    writerText = await writer.provider.complete({
      system: WRITER_SYSTEM_PROMPT,
      messages: [{ role: "user", content: prompt }],
      maxTokens: WRITER_MAX_TOKENS,
      onCost: (usd) => { cost = usd; },
    });
    await settle(1, writerEstimate, cost);
  } catch (error) {
    const code = error instanceof LlmError ? error.code : "LLM_ERROR";
    const report = skipReport(item, date, now, `writer_failed:${code}`, providersInfo, previous);
    report.callCount = callCount;
    report.diff = diff;
    report.snapshotFetchedAt = snapshot.fetchedAt;
    report.errors = [...snapshot.errors, `Writer step failed (${code}).`];
    await kvPutJson(kv, KEY.snapshot(item.id), snapshot, limits.ttlDays * 24 * 60 * 60);
    await saveReport(kv, report);
    return { report, item };
  }

  let raw: Record<string, unknown>;
  try {
    raw = parseWriterJson(writerText);
  } catch {
    const report = skipReport(item, date, now, "writer_invalid_json", providersInfo, previous);
    report.callCount = callCount;
    report.diff = diff;
    report.snapshotFetchedAt = snapshot.fetchedAt;
    report.errors = [...snapshot.errors, "Writer output was not valid JSON."];
    await kvPutJson(kv, KEY.snapshot(item.id), snapshot, limits.ttlDays * 24 * 60 * 60);
    await saveReport(kv, report);
    return { report, item };
  }

  const validated = validateWriterOutput(raw, {
    snapshot,
    diff,
    researchText,
    researchSourceUrls: researchSources.map((source) => source.url),
  });

  const generatedAt = now.toISOString();
  const report: MonitorReport = {
    id: item.id,
    ingredient: item.ingredient,
    date,
    generatedAt,
    providers: providersInfo,
    callCount,
    droppedCount: validated.droppedCount,
    skipped: false,
    sections: validated.sections,
    diff,
    snapshotFetchedAt: snapshot.fetchedAt,
    errors: snapshot.errors.map((error) => redactSecrets(error, env)),
  };
  // Redact model-generated text and citation labels before publishing.
  const redactEntry = (entry: ReportSections["summary"][number]) => ({
    ...entry,
    text: redactSecrets(entry.text, env),
    textEn: redactSecrets(entry.textEn, env),
    sources: entry.sources.map((source) => ({ ...source, label: redactSecrets(source.label, env) })),
  });
  report.sections = {
    marketTrend: report.sections.marketTrend.map(redactEntry),
    patentTrend: report.sections.patentTrend.map(redactEntry),
    summary: report.sections.summary.map(redactEntry),
    nextActions: report.sections.nextActions.map(redactEntry),
  };

  await kvPutJson(kv, KEY.snapshot(item.id), snapshot, limits.ttlDays * 24 * 60 * 60);
  await saveReport(kv, report);

  const updated: WatchItem = {
    ...item,
    lastRunAt: generatedAt,
    lastReportDate: date,
  };
  await saveLastRun(kv, updated);
  return { report, item: updated };
}

export interface ScheduledSummary {
  date: string;
  processed: number;
  skipped: number;
  reports: Array<{ id: string; skipped: boolean; callCount: number; droppedCount: number }>;
}

export async function runScheduledMonitor(
  env: WorkerEnv,
  now: Date = new Date(),
  deps: RunDeps = {},
): Promise<ScheduledSummary> {
  const kv = env.MONITOR_KV;
  const summary: ScheduledSummary = { date: bangkokDate(now), processed: 0, skipped: 0, reports: [] };
  if (!kv) return summary;
  const items = await listWatchItems(kv, now);
  const due = selectDueItems(items, now);
  for (const item of due) {
    if (await getReport(kv, item.id, summary.date)) continue;
    const outcome = await runMonitorItem(env, kv, item, now, deps);
    summary.processed += 1;
    if (outcome.report.skipped) summary.skipped += 1;
    summary.reports.push({
      id: item.id,
      skipped: outcome.report.skipped,
      callCount: outcome.report.callCount,
      droppedCount: outcome.report.droppedCount,
    });
  }
  return summary;
}

/** Exported for tests that need a fake provider without env keys. */
export function mockConfiguredProvider(provider: LlmProvider): ConfiguredProvider {
  return {
    provider,
    providerId: provider.id,
    model: provider.model,
    keyEnv: "TEST",
  };
}
