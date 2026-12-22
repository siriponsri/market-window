<script lang="ts">
  import { t } from "../../lib/strings/monitor.ts";
  import { ui } from "../../lib/state.svelte.ts";
  import {
    formatReportDay,
    isSafeHttpUrl,
    localiseDates,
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
    { key: "summary", label: "monSectionSummary" },
    { key: "marketTrend", label: "monSectionMarket" },
    { key: "patentTrend", label: "monSectionPatent" },
    { key: "nextActions", label: "monSectionNext" },
  ] as const;
</script>

<section class="panel mon-panel" aria-labelledby="mon-report-h" data-testid="monitor-report">
  <div class="panel-head">
    <h2 id="mon-report-h">{t("monReportHeading")}</h2>
  </div>
  <div class="panel-body">
    {#if loading}
      <p class="mon-note" role="status">{t("monLoading")}</p>
    {:else if error}
      <p class="mon-error" role="alert">{t("monReportLoadFailed")}</p>
      <button type="button" class="btn btn-2 btn-sm" onclick={onRetry}>{t("monRetry")}</button>
    {:else if !report}
      <p class="mon-note" data-testid="monitor-no-report">{t("monNoReport")}</p>
    {:else}
      <header class="mon-report-head">
        <h3 class="mon-report-title" lang="en">{report.ingredient}</h3>
        <p class="mon-report-date" data-testid="monitor-report-date">
          {t("monReportDate", { date: formatReportDay(report.date, ui.lang) })}
        </p>
        {#if report.skipped}
          <p class="mon-skipped" role="status" data-testid="monitor-skipped">
            {t("monSkipped", { reason: report.skipReason ?? "" })}
          </p>
        {/if}
        <p class="mon-notice" role="note" data-testid="monitor-notice">{t("monNotice")}</p>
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
                  <p class="mon-item-text" lang={showThai ? "th" : "en"}>{localiseDates(showThai ? item.text : item.textEn, showThai ? "th" : "en")}</p>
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

      <details class="mon-about" data-testid="monitor-about">
        <summary>{t("monAbout")}</summary>
        <ul data-testid="monitor-providers">
          <li>{t("monProviderResearch", { provider: providerLabel(report.providers.research, ui.lang) })}</li>
          <li>{t("monProviderWriter", { provider: providerLabel(report.providers.writer, ui.lang) })}</li>
          <li>{t("monCalls", { n: report.callCount })}</li>
          <li>{t("monDropped", { n: report.droppedCount })}</li>
        </ul>
      </details>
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
  .panel-body { padding: var(--s5) var(--s6) var(--s6); }
  .mon-report-head { display: grid; gap: 4px; }
  .mon-report-title {
    margin: 0;
    font-size: clamp(1.75rem, 1.6vw + 1rem, 2.4rem);
    font-weight: 600;
    line-height: 1.2;
    color: var(--head);
    overflow-wrap: break-word;
  }
  .mon-report-title::first-letter { text-transform: uppercase; }
  .mon-report-date,
  .mon-notice,
  .mon-skipped {
    margin: 0;
    font-size: var(--t-sm);
    line-height: 1.6;
    color: var(--muted);
    overflow-wrap: break-word;
  }
  .mon-report-date { font-weight: 600; color: var(--ink-2); }
  .mon-skipped { color: var(--danger, #a4262c); }
  .mon-section { margin-top: var(--s6); }
  .mon-section h3,
  .mon-history h3 {
    margin: 0 0 var(--s2);
    padding-bottom: var(--s2);
    border-bottom: 1px solid var(--line);
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--head);
  }
  .mon-items {
    list-style: none;
    display: grid;
    gap: var(--s5);
    margin: var(--s4) 0 0;
    padding: 0;
  }
  .mon-item { max-width: 78ch; overflow-wrap: break-word; }
  .mon-item-text {
    margin: 0;
    font-size: var(--t-lg);
    line-height: 1.7;
    color: var(--ink);
    text-wrap: pretty;
  }
  .mon-sources {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 6px var(--s4);
    margin: 6px 0 0;
    padding: 0;
  }
  .mon-source {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
    font-size: 0.9375rem;
  }
  .mon-source a {
    color: var(--link, var(--head));
    overflow-wrap: anywhere;
  }
  .mon-badge {
    flex: none;
    padding: 1px 8px;
    font-size: 0.8125rem;
    font-weight: 600;
    border-radius: 6px;
    white-space: nowrap;
  }
  .mon-badge-official { color: var(--head); background: var(--select); }
  .mon-badge-web { color: var(--ink-2); box-shadow: inset 0 0 0 1px var(--line); }
  .mon-about { margin-top: var(--s6); border-block: 1px solid var(--line); }
  .mon-about summary {
    display: flex;
    align-items: center;
    min-height: 48px;
    font-weight: 600;
    color: var(--ink-2);
    cursor: pointer;
  }
  .mon-about ul {
    list-style: none;
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0 0 var(--s4);
    font-size: var(--t-sm);
    color: var(--ink-2);
    overflow-wrap: anywhere;
  }
  .mon-history { margin-top: var(--s5); }
  .mon-history h3 { border: 0; padding: 0; font-size: var(--t-md); }
  .mon-history ul {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
  }
  .mon-history .is-current { background: var(--select); font-weight: 700; }
  .mon-note {
    margin: 0;
    font-size: var(--t-sm);
    color: var(--muted);
    overflow-wrap: break-word;
  }
  .mon-error {
    font-size: var(--t-sm);
    color: var(--danger, #a4262c);
  }
  @media (max-width: 640px) { .panel-body { padding: var(--s4); } }
</style>
