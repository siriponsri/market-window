<script lang="ts">
  import PageHeader from "./PageHeader.svelte";
  import DrugSearch from "./live/DrugSearch.svelte";
  import type { Backend, SearchHit, SearchResult } from "../lib/backend.ts";
  import type { PackSummary } from "../lib/view.ts";
  import { SEARCH_LIMIT } from "../lib/view.ts";
  import { nameOf } from "../lib/label.ts";
  import { drugHash, portfolioHash, replayHash, tr } from "../lib/state.svelte.ts";

  let {
    backend,
    summary,
    packError = "",
    onRetry,
  }: { backend: Backend; summary: PackSummary | null; packError?: string; onRetry: () => void } = $props();

  let query = $state("");
  let result = $state<SearchResult | null>(null);
  let failure = $state("");
  let seq = 0;

  async function run(q: string) {
    const mine = ++seq;
    try {
      const next = await backend.search(q);
      if (mine === seq) {
        result = next;
        failure = "";
      }
    } catch (error) {
      if (mine === seq) failure = error instanceof Error ? error.message : String(error);
    }
  }

  $effect(() => {
    if (summary) void run(query);
  });

  const budgetText = (hit: SearchHit) =>
    hit.budget_24 === "inside" ? tr("budgetInside") : hit.budget_24 === "boundary" ? tr("budgetBoundary") : tr("budgetOutside");

  function onEnter(event: KeyboardEvent) {
    if (summary && event.key === "Enter" && result?.mode === "search" && result.hits.length > 0) {
      location.hash = drugHash(result.hits[0].drug_id);
    }
  }
</script>

<PageHeader title={tr("startTitle")}>{#snippet pretitle()}<p>{tr("navDossiers")}</p>{/snippet}</PageHeader>

<section class="live-start" aria-labelledby="live-start-h">
  <h2 id="live-start-h" class="live-start-title">{tr("liveModeLabel")}</h2>
  <DrugSearch variant="start" />
</section>

{#if summary}
<section class="prepared" aria-labelledby="prepared-h">
  <h2 id="prepared-h" class="secondary-title">{tr("liveBackToPacks")}</h2>
  <p class="secondary-note">{tr("startLede", { n: summary.roster_size })}</p>

  <div class="search-box">
    <label for="q">{tr("searchLabel")}</label>
    <input id="q" type="search" autocomplete="off" spellcheck="false" bind:value={query} onkeydown={onEnter} aria-describedby="q-hint" />
    <p class="small" id="q-hint">{tr("searchHint")}</p>
  </div>

  <section class="results" aria-live="polite">
    {#if failure}
      <p class="field-msg" role="alert">{failure}</p>
    {:else if result}
      {#if result.mode === "search" && result.total === 0}
        <p>{tr("noMatch", { q: result.query })}</p>
      {:else}
        <div class="panel">
          <div class="panel-head">
            <h2>{result.mode === "queue" ? tr("queueTitle") : tr("resultsCount", { n: result.total })}</h2>
            <span class="panel-meta">
              {#if result.mode === "queue"}{tr("queueMeta", { k: result.hits.length, n: result.total })}{:else if result.total > SEARCH_LIMIT}{tr("resultsCapped", { k: SEARCH_LIMIT, n: result.total })}{/if}
            </span>
          </div>
          {#if result.mode === "queue"}<p class="empty">{tr("queueNote")}</p>{/if}
          <div class="tablewrap">
            <table>
              <caption class="sr-only">{tr("resultsTable")}</caption>
              <thead>
                <tr><th scope="col">{tr("colDrug")}</th><th scope="col">{tr("colUnii")}</th><th scope="col" class="c-num">{tr("colRank")}</th><th scope="col">{tr("colBudget")}</th></tr>
              </thead>
              <tbody>
                {#each result.hits as hit (hit.drug_id)}
                  <tr>
                    <td>
                      <a class="drug" lang="en" href={drugHash(hit.drug_id)}>{nameOf(hit)}</a>
                      {#if hit.matched_alias}<span class="alias small" lang="en">{tr("matchedOn", { alias: hit.matched_alias })}</span>{/if}
                    </td>
                    <td class="unii">{hit.active_moiety_unii.join(", ") || "-"}</td>
                    <td class="c-num">{hit.rank_24} / {summary.roster_size}</td>
                    <td>{budgetText(hit)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <div class="cards panel-body">
            {#each result.hits as hit (hit.drug_id)}
              <a class="card" href={drugHash(hit.drug_id)}>
                <b lang="en">{nameOf(hit)}</b>
                {#if hit.matched_alias}<span lang="en">{tr("matchedOn", { alias: hit.matched_alias })}</span>{/if}
                <span class="unii">UNII {hit.active_moiety_unii.join(", ") || "-"}</span>
                <span>{tr("colRank")}: {hit.rank_24} / {summary.roster_size}</span>
                <span>{budgetText(hit)}</span>
              </a>
            {/each}
          </div>
        </div>
      {/if}
    {/if}
  </section>
</section>
{:else if packError}
  <div class="state" role="alert">
    <h2>{tr("packError")}</h2>
    <p>{tr("packErrorBody")} <code>{packError}</code></p>
    <button type="button" class="btn" onclick={onRetry}>{tr("retry")}</button>
  </div>
{/if}

<section class="secondary mt" aria-labelledby="tools-h">
  <h2 id="tools-h" class="secondary-title">{tr("startToolsTitle")}</h2>
  <p class="secondary-note">{tr("startToolsBody")}</p>
  <ul class="secondary-links">
    <li><a href={portfolioHash()}>{tr("startToolsImport")}</a></li>
    <li><a href="#/scout">{tr("startToolsScout")}</a></li>
    <li><a href="#/patent">{tr("startToolsPatent")}</a></li>
    <li><a href={replayHash()}>{tr("replayPromoLink")}</a><span>. {tr("replayPromo")}</span></li>
  </ul>
</section>

<p class="icon-credit">Icons: Font Awesome Free 7.3.1 (CC BY 4.0), fonticons.com</p>

<style>
  .icon-credit { margin-top: var(--s5); color: var(--muted); font-size: 14px; }
  .live-start { margin-top: var(--s4); max-width: 720px; }
  .live-start-title { font-size: var(--t-xl); font-weight: 700; color: var(--head); }
  .prepared { margin-top: var(--s6); padding-top: var(--s4); border-top: 1px solid var(--line); }
  .prepared .search-box { margin-top: var(--s4); }
  .secondary { max-width: 720px; margin-top: var(--s5); padding-top: var(--s4); border-top: 1px solid var(--line); }
  .secondary-title { margin: 0; font-size: var(--t-md); font-weight: 700; color: var(--head); }
  .secondary-note { margin: var(--s2) 0 0; font-size: var(--t-md); color: var(--ink-2); max-width: 62ch; }
  .secondary-links { list-style: none; margin: var(--s3) 0 0; padding: 0; display: grid; gap: max(8px, var(--s2)); font-size: var(--t-md); }
  .secondary-links li { margin: 0; }
  .secondary-links a { display: inline-flex; align-items: center; min-height: 24px; padding-block: 2px; font-weight: 600; }
  .secondary-links span { color: var(--ink-2); }
</style>
