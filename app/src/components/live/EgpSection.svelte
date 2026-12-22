<script lang="ts">
  import { getEgpContracts, type EgpData, type EgpProject } from "../../lib/live/egp.ts";
  import type { Envelope } from "../../lib/live/types.ts";
  import { formatFetchTime } from "../../lib/liveDossier.ts";
  import { t3d } from "../../lib/strings/live3d.ts";
  import { ui } from "../../lib/state.svelte.ts";
  import LiveSkeleton from "./LiveSkeleton.svelte";
  import LiveError from "./LiveError.svelte";

  let { ingredient }: { ingredient: string } = $props();

  let env = $state<Envelope<EgpData> | null>(null);
  let loading = $state(true);
  let retryTick = $state(0);
  let seq = 0;

  async function load(name: string, mine: number) {
    loading = true;
    const result = await getEgpContracts(name);
    if (mine !== seq) return;
    env = result;
    loading = false;
  }

  $effect(() => {
    const name = ingredient;
    void retryTick;
    const mine = ++seq;
    env = null;
    loading = true;
    void load(name, mine);
    return () => {
      if (seq === mine) seq += 1;
    };
  });

  const data = $derived(env?.data ?? null);
  const projects = $derived(data?.projects ?? []);
  // Long tables (up to 200 projects) stack into very tall cards on phones; show the newest few first.
  const INITIAL_ROWS = 10;
  let showAll = $state(false);
  const visibleProjects = $derived(showAll ? projects : projects.slice(0, INITIAL_ROWS));

  function retry() {
    retryTick += 1;
  }

  function yearsLabel(years: readonly number[]): string {
    if (years.length === 0) return "";
    if (years.length === 1) return String(years[0]);
    const contiguous = years.every((year, index) => index === 0 || year === years[index - 1] + 1);
    return contiguous ? `${years[0]}–${years[years.length - 1]}` : years.join(", ");
  }

  function formatNumber(value: number): string {
    return new Intl.NumberFormat(ui.lang === "th" ? "th-TH" : "en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  function formatDate(iso: string | null): string {
    if (!iso) return t3d("egpNotStated");
    const date = new Date(`${iso}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) return t3d("egpNotStated");
    const locale = ui.lang === "th" ? "th-TH-u-ca-buddhist-nu-latn" : "en-GB";
    try {
      return new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(date);
    } catch {
      return iso;
    }
  }

  function buyerText(project: EgpProject): string {
    return project.buyer || project.buyerSub || t3d("egpNotStated");
  }

  function methodText(project: EgpProject): string {
    return project.method || t3d("egpNotStated");
  }
</script>

<section class="panel live-panel" data-testid="live-egp" aria-labelledby="live-egp-h">
  <div class="panel-head">
    <h2 id="live-egp-h">{t3d("egpTitle")}</h2>
  </div>
  <div class="panel-body">
    {#if loading}
      <LiveSkeleton rows={5} />
    {:else if !env || !data}
      {#if env}<LiveError {env} onRetry={retry} />{/if}
    {:else if projects.length === 0}
      <p class="live-empty" role="status" data-testid="egp-empty">
        {t3d("egpEmpty", { ingredient, years: yearsLabel(data.years) })}
      </p>
      <p class="egp-hint">{t3d("egpEmptyHint")}</p>
      <p class="egp-source" data-testid="egp-source">
        {t3d("egpSource", { source: env.source, time: formatFetchTime(env.fetchedAt, ui.lang) })}
      </p>
    {:else}
      <p class="egp-totals" role="status" data-testid="egp-totals">
        {t3d("egpTotals", {
          total: data.total,
          years: yearsLabel(data.years),
          shown: projects.length,
        })}
      </p>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        class="egp-tablewrap"
        data-testid="egp-tablewrap"
        tabindex="0"
        role="region"
        aria-label={t3d("egpCaption", { ingredient })}
      >
        <table class="egp-table" data-testid="egp-table">
          <caption class="egp-caption">{t3d("egpCaption", { ingredient })}</caption>
          <thead>
            <tr>
              <th scope="col">{t3d("egpColDate")}</th>
              <th scope="col">{t3d("egpColBuyer")}</th>
              <th scope="col">{t3d("egpColProject")}</th>
              <th scope="col">{t3d("egpColMethod")}</th>
              <th scope="col" class="egp-num">{t3d("egpColBudget")}</th>
              <th scope="col" class="egp-num">{t3d("egpColAgreed")}</th>
              <th scope="col">{t3d("egpColWinners")}</th>
            </tr>
          </thead>
          <tbody>
            {#each visibleProjects as project, index (`${project.projectId}-${index}`)}
              <tr data-testid="egp-row">
                <td class="egp-date">{formatDate(project.transactionDate)}</td>
                <td lang="th">{buyerText(project)}</td>
                <td class="egp-project" lang="th">
                  {project.projectName || t3d("egpNotStated")}
                </td>
                <td lang="th">{methodText(project)}</td>
                <td class="egp-num">
                  {#if project.budgetThb !== null}
                    {formatNumber(project.budgetThb)}
                  {:else}
                    <span class="egp-note">{t3d("egpNotStated")}</span>
                  {/if}
                </td>
                <td class="egp-num">
                  {#if project.agreedPriceThb !== null}
                    {formatNumber(project.agreedPriceThb)}
                  {:else}
                    <span class="egp-note">{t3d("egpNotStated")}</span>
                  {/if}
                </td>
                <td class="egp-winners">
                  {#if project.winners.length === 0}
                    <span class="egp-note">{t3d("egpNotStated")}</span>
                  {:else}
                    {#each project.winners as winner, winnerIndex (`${winner.contractNo}-${winnerIndex}`)}
                      <span class="egp-winner" lang="th">{winner.name || t3d("egpNotStated")}</span>
                      {#if winner.contractNo}
                        <span class="egp-contract">
                          {t3d("egpContractNo", { no: winner.contractNo })}
                        </span>
                      {/if}
                    {/each}
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#if projects.length > INITIAL_ROWS}
        <button type="button" class="btn btn-2 btn-sm egp-more" aria-expanded={showAll} data-testid="egp-more" onclick={() => (showAll = !showAll)}>
          {showAll ? t3d("egpShowFewer") : t3d("egpShowAll", { n: projects.length })}
        </button>
      {/if}
      {#if data.truncated}
        <p class="egp-note egp-truncated" data-testid="egp-truncated">{t3d("egpTruncated")}</p>
      {/if}
      <p class="egp-note" data-testid="egp-note">{t3d("egpNote")}</p>
      <p class="egp-source" data-testid="egp-source">
        {t3d("egpSource", { source: env.source, time: formatFetchTime(env.fetchedAt, ui.lang) })}
      </p>
    {/if}
  </div>
</section>

<style>
  .egp-more { margin-top: 12px; align-self: start; justify-self: start; }
  .egp-caption {
    caption-side: top;
    padding: 0 0 var(--s2);
    text-align: left;
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--ink-2);
  }
  .egp-totals {
    margin-bottom: var(--s2);
    font-size: var(--t-sm);
    font-weight: 600;
    color: var(--head);
  }
  .egp-tablewrap {
    max-width: 100%;
    min-width: 0;
    overflow-x: auto;
    border-top: 2px solid var(--head);
    border-bottom: 2px solid var(--head);
  }
  .egp-tablewrap:focus-visible {
    outline: 2px solid var(--accent-fill);
    outline-offset: 2px;
  }
  .egp-table {
    width: 100%;
    min-width: 980px;
    border-collapse: collapse;
    table-layout: auto;
  }
  .egp-table th,
  .egp-table td {
    padding: 10px 12px;
    text-align: left;
    vertical-align: top;
    font-size: var(--t-sm);
    line-height: 1.4;
    color: var(--ink);
    border-bottom: 1px solid var(--line);
    overflow-wrap: break-word;
  }
  .egp-table thead th {
    font-size: var(--t-xs);
    font-weight: 700;
    color: var(--muted);
    border-bottom: 1px solid var(--head);
    vertical-align: bottom;
  }
  .egp-table tbody tr:last-child td {
    border-bottom: 0;
  }
  .egp-table .egp-num {
    text-align: right;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .egp-project {
    font-weight: 600;
    min-width: 13rem;
  }
  .egp-date {
    white-space: nowrap;
  }
  .egp-table .egp-winners {
    min-width: 11rem;
  }
  .egp-winners > span {
    display: block;
  }
  .egp-winner {
    font-weight: 600;
  }
  .egp-contract {
    margin-top: 2px;
    font-size: var(--t-xs);
    color: var(--muted);
  }
  .egp-note,
  .egp-hint,
  .egp-source,
  .egp-totals {
    max-width: 74ch;
    overflow-wrap: break-word;
  }
  .egp-note {
    margin-top: var(--s2);
    font-size: var(--t-sm);
    color: var(--ink-2);
  }
  .egp-truncated {
    color: var(--ink-2);
  }
  .egp-hint {
    margin-top: var(--s1);
    font-size: var(--t-xs);
    color: var(--muted);
  }
  .egp-source {
    margin-top: var(--s2);
    font-size: var(--t-sm);
    color: var(--muted);
  }
  .egp-winners .egp-note,
  .egp-table .egp-note {
    margin-top: 0;
    font-size: var(--t-sm);
    color: var(--muted);
  }
  @media (max-width: 640px) {
    .egp-table {
      min-width: 820px;
    }
    .egp-table th,
    .egp-table td {
      padding: 8px 10px;
    }
  }
  @media print {
    .egp-table .egp-winners {
      min-width: 0;
    }
    .egp-tablewrap {
      overflow: visible;
    }
    .egp-table {
      min-width: 0;
    }
  }
</style>
