<script lang="ts">
  import { t, weekdayKey } from "../../lib/strings/monitor.ts";
  import { ui } from "../../lib/state.svelte.ts";
  import { formatMonitorDate, nextRunForItem, type WatchItemView } from "../../lib/monitor.ts";

  let {
    items,
    selectedId,
    loading,
    error,
    onRetry,
    onSelect,
  }: {
    items: WatchItemView[];
    selectedId: string | null;
    loading: boolean;
    error: string;
    onRetry: () => void;
    onSelect: (id: string) => void;
  } = $props();

  function frequencyText(item: WatchItemView): string {
    if (item.frequency === "daily") return t("monDailyAt");
    const day = typeof item.weekday === "number" ? t(weekdayKey(item.weekday)) : "";
    return day ? t("monWeekdayOn", { day }) : t("monWeekly");
  }
</script>

<section class="panel mon-panel" aria-labelledby="mon-watch-h" data-testid="monitor-watchlist">
  <div class="panel-head">
    <h2 id="mon-watch-h">{t("monWatchHeading")}</h2>
    <button type="button" class="btn btn-2 btn-sm" onclick={onRetry} data-testid="monitor-refresh">{t("monRefresh")}</button>
  </div>
  <div class="panel-body">
    {#if loading}
      <p class="mon-note" role="status">{t("monLoading")}</p>
    {:else if error}
      <p class="mon-error" role="alert">{t("monErrWatchLoad")}</p>
      <button type="button" class="btn btn-2 btn-sm" onclick={onRetry}>{t("monRetry")}</button>
    {:else if items.length === 0}
      <p class="mon-note" data-testid="monitor-empty">{t("monWatchEmpty")}</p>
    {:else}
      <div class="mon-tablewrap">
        <!-- svelte-ignore a11y_no_redundant_roles (Preserve table semantics when mobile CSS changes display.) -->
        <table class="mon-table" role="table">
          <thead>
            <tr>
              <th scope="col">{t("monColIngredient")}</th>
              <th scope="col">{t("monColFrequency")}</th>
              <th scope="col">{t("monColNextRun")}</th>
              <th scope="col">{t("monColLastReport")}</th>
              <th scope="col"><span class="mon-sr-only">{t("monView")}</span></th>
            </tr>
          </thead>
          <!-- svelte-ignore a11y_no_redundant_roles (Preserve row group semantics in the stacked mobile layout.) -->
          <tbody role="rowgroup">
            {#each items as item (item.id)}
              <!-- svelte-ignore a11y_no_redundant_roles (Preserve row semantics when mobile CSS uses grid.) -->
              <tr role="row" class:is-selected={selectedId === item.id} data-testid="monitor-item">
                <td role="cell" class="mon-ingredient">{item.ingredient}</td>
                <td role="cell" class="mon-cadence">{frequencyText(item)}</td>
                <td role="cell" class="mon-date"><span class="mon-mobile-label">{t("monColNextRun")}</span>{formatMonitorDate(nextRunForItem(item), ui.lang)}</td>
                <td role="cell" class="mon-date">
                  <span class="mon-mobile-label">{t("monColLastReport")}</span>
                  {#if item.lastReportDate}
                    {formatMonitorDate(item.lastRunAt ?? item.lastReportDate, ui.lang)}
                  {:else}
                    <span class="mon-muted">{t("monNever")}</span>
                  {/if}
                </td>
                <td role="cell" class="mon-action">
                  <button
                    type="button"
                    class="btn btn-2 btn-sm"
                    onclick={() => onSelect(item.id)}
                    aria-pressed={selectedId === item.id}
                    data-testid="monitor-view-report"
                  >
                    {selectedId === item.id ? t("monViewing") : t("monView")}
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>
</section>

<style>
  .mon-tablewrap {
    max-width: 100%;
    min-width: 0;
    overflow-x: auto;
  }
  .mon-table {
    width: 100%;
    border-collapse: collapse;
    table-layout: auto;
  }
  .mon-table th,
  .mon-table td {
    padding: 10px 12px;
    text-align: left;
    vertical-align: middle;
    font-size: var(--t-sm);
    line-height: 1.4;
    color: var(--ink);
    border-bottom: 1px solid var(--line);
    overflow-wrap: break-word;
  }
  .mon-table thead th {
    font-size: var(--t-xs);
    font-weight: 700;
    color: var(--muted);
    border-bottom: 1px solid var(--head);
  }
  .mon-ingredient {
    font-weight: 600;
  }
  .mon-table tr.is-selected td {
    background: var(--select);
  }
  .mon-note,
  .mon-muted {
    font-size: var(--t-sm);
    color: var(--muted);
    overflow-wrap: break-word;
  }
  .mon-error {
    font-size: var(--t-sm);
    color: var(--danger, #a4262c);
  }
  .mon-mobile-label { display: none; }
  @media (max-width: 640px) {
    .mon-table, .mon-table tbody { display: block; }
    .mon-table thead { display: none; }
    .mon-table tr {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      padding: var(--s2);
      border-bottom: 1px solid var(--line);
    }
    .mon-table tr:last-child { border-bottom: 0; }
    .mon-table tr.is-selected { background: var(--select); border-radius: var(--r-control, 10px); }
    .mon-table td { display: block; border: 0; padding: 4px; }
    .mon-ingredient, .mon-cadence, .mon-action { grid-column: 1 / -1; }
    .mon-date { font-variant-numeric: tabular-nums; }
    .mon-mobile-label { display: block; color: var(--muted); font-weight: 600; }
  }
  .mon-sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
</style>
