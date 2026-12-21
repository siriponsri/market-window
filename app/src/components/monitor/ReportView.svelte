<script lang="ts">
  import { t } from "../../lib/strings/monitor.ts";
  import { ui } from "../../lib/state.svelte.ts";
  import {
    formatReportDay,
    isSafeHttpUrl,
    providerLabel,
    type MonitorHistoryEntry,
    type MonitorReport,
  } from "../../lib/monitor.ts";

  let {
    report,
    history,
    loading,
    error,
    onSelectDate,
    onRetry,
  }: {
    report: MonitorReport | null;
    history: MonitorHistoryEntry[];
    loading: boolean;
    error: string;
    onSelectDate: (date: string) => void;
    onRetry: () => void;
  } = $props();

  const sections = [
    { key: "marketTrend", label: "monSectionMarket" },
    { key: "patentTrend", label: "monSectionPatent" },
    { key: "summary", label: "monSectionSummary" },
    { key: "nextActions", label: "monSectionNext" },
  ] as const;
</script>

<section class="panel mon-panel" aria-labelledby="mon-report-h" data-testid="monitor-report">
  <div class="panel-head">
    <h2 id="mon-report-h">{t("monReportHeading")}</h2>
    {#if report}
      <button type="button" class="btn btn-2 btn-sm" onclick={onRetry}>{t("monRefresh")}</button>
    {/if}
  </div>
  <div class="panel-body">
    <p class="mon-notice" role="note" data-testid="monitor-notice">{t("monNotice")}</p>
    {#if loading}
      <p class="mon-note" role="status">{t("monLoading")}</p>
    {:else if error}
      <p class="mon-error" role="alert">{t("monReportLoadFailed")}</p>
      <button type="button" class="btn btn-2 btn-sm" onclick={onRetry}>{t("monRetry")}</button>
    {:else if !report}
      <p class="mon-note" data-testid="monitor-no-report">{t("monNoReport")}</p>
    {:else}
      <header class="mon-report-head">
        <h3 class="mon-report-title">{report.ingredient}</h3>
        <p class="mon-report-date" data-testid="monitor-report-date">
          {t("monReportDate", { date: formatReportDay(report.date, ui.lang) })}
        </p>
        <p class="mon-providers" data-testid="monitor-providers">
          <span>{t("monProviderResearch", { provider: providerLabel(report.providers.research, ui.lang) })}</span>
          <span>{t("monProviderWriter", { provider: providerLabel(report.providers.writer, ui.lang) })}</span>
        </p>
        <p class="mon-meta">
          <span>{t("monCalls", { n: report.callCount })}</span>
          <span>{t("monDropped", { n: report.droppedCount })}</span>
        </p>
        {#if report.skipped}
          <p class="mon-skipped" role="status" data-testid="monitor-skipped">
            {t("monSkipped", { reason: report.skipReason ?? "" })}
          </p>
        {/if}
      </header>

      {#each sections as section (section.key)}
        <section class="mon-section" data-testid={`monitor-section-${section.key}`} aria-labelledby={`mon-sec-${section.key}`}>
          <h3 id={`mon-sec-${section.key}`}>{t(section.label)}</h3>
          {#if report.sections[section.key].length === 0}
            <p class="mon-note">{t("monEmptySection")}</p>
          {:else}
            <ul class="mon-items">
              {#each report.sections[section.key] as item, index (`${section.key}-${index}`)}
                {@const showThai = ui.lang === "th" ? Boolean(item.text.trim()) : !item.textEn.trim()}
                <li class="mon-item">
                  <p class="mon-item-text" lang={showThai ? "th" : "en"}>{showThai ? item.text : item.textEn}</p>
                  {#if item.sources.length > 0}
                    <ul class="mon-sources" aria-label={t("monSources")}>
                      {#each item.sources as source (`${source.kind}-${source.url}`)}
                        <li class="mon-source">
                          <span class:mon-badge-official={source.kind === "official"} class:mon-badge-web={source.kind === "web"} class="mon-badge">
                            {source.kind === "official" ? t("monSourceOfficial") : t("monSourceWeb")}
                          </span>
                          {#if isSafeHttpUrl(source.url)}
                            <a href={source.url} target="_blank" rel="noopener noreferrer" title={source.url}>{source.label}</a>
                          {:else}
                            <span>{source.label}</span>
                          {/if}
                        </li>
                      {/each}
                    </ul>
                  {/if}
                </li>
              {/each}
            </ul>
          {/if}
        </section>
      {/each}
    {/if}

    {#if history.length > 0}
      <nav class="mon-history" aria-label={t("monHistory")} data-testid="monitor-history">
        <h3>{t("monHistory")}</h3>
        <ul>
          {#each history as entry (entry.date)}
            <li>
              <button
                type="button"
                class="btn btn-2 btn-sm"
                class:is-current={report?.date === entry.date}
                onclick={() => onSelectDate(entry.date)}
                aria-pressed={report?.date === entry.date}
              >
                {formatReportDay(entry.date, ui.lang)}
              </button>
            </li>
          {/each}
        </ul>
      </nav>
    {/if}
  </div>
</section>

<style>
  .mon-notice {
    max-width: 74ch;
    margin-bottom: var(--s3);
    padding: 10px 12px;
    font-size: var(--t-sm);
    line-height: 1.5;
    color: var(--ink);
    border: 1px solid var(--line);
    background: var(--accent-soft, rgba(0, 0, 0, 0.04));
    overflow-wrap: break-word;
  }
  .mon-report-head {
    margin-bottom: var(--s3);
  }
  .mon-report-title {
    margin: 0;
    font-size: var(--t-lg, 1.25rem);
    color: var(--head);
    overflow-wrap: break-word;
  }
  .mon-report-date,
  .mon-providers,
  .mon-meta,
  .mon-skipped {
    margin-top: 4px;
    font-size: var(--t-sm);
    color: var(--ink-2);
    overflow-wrap: break-word;
  }
  .mon-providers, .mon-meta { display: flex; flex-wrap: wrap; gap: 0 var(--s3); }
  .mon-skipped {
    color: var(--danger, #a4262c);
  }
  .mon-section {
    margin-top: var(--s3);
    padding-top: var(--s2);
    border-top: 1px solid var(--line);
  }
  .mon-section h3,
  .mon-history h3 {
    margin: 0 0 var(--s2);
    font-size: var(--t-md, 1rem);
    color: var(--head);
  }
  .mon-items {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--s2);
  }
  .mon-item {
    padding: 10px 12px;
    border: 1px solid var(--line);
    border-radius: 4px;
    overflow-wrap: break-word;
  }
  .mon-item-text {
    margin: 0;
    font-size: var(--t-sm);
    line-height: 1.6;
    color: var(--ink);
  }
  .mon-sources {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
    margin: 8px 0 0;
    padding: 0;
  }
  .mon-source {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font-size: var(--t-xs);
    min-width: 0;
  }
  .mon-source a {
    color: var(--link, var(--head));
    overflow-wrap: anywhere;
  }
  .mon-badge {
    display: inline-block;
    padding: 1px 7px;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    border-radius: 2px;
    border: 1px solid var(--line);
    white-space: nowrap;
  }
  .mon-badge-official {
    color: var(--head);
    border-color: var(--head);
  }
  .mon-badge-web {
    color: var(--muted);
  }
  .mon-history {
    margin-top: var(--s4, 24px);
    padding-top: var(--s2);
    border-top: 1px solid var(--line);
  }
  .mon-history ul {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
  }
  .mon-history .is-current {
    border-color: var(--head);
    font-weight: 700;
  }
  .mon-note {
    font-size: var(--t-sm);
    color: var(--muted);
    overflow-wrap: break-word;
  }
  .mon-error {
    font-size: var(--t-sm);
    color: var(--danger, #a4262c);
  }
</style>
