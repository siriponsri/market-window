<script lang="ts">
  import type { Backend, SearchHit, SearchResult } from "../lib/backend.ts";
  import type { PackSummary } from "../lib/view.ts";
  import { SEARCH_LIMIT } from "../lib/view.ts";
  import { nameOf } from "../lib/label.ts";
  import { drugHash, portfolioHash, replayHash, tr } from "../lib/state.svelte.ts";

  let { backend, summary }: { backend: Backend; summary: PackSummary } = $props();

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
    void run(query);
  });

  const budgetText = (hit: SearchHit) =>
    hit.budget_24 === "inside" ? tr("budgetInside") : hit.budget_24 === "boundary" ? tr("budgetBoundary") : tr("budgetOutside");

  function onEnter(event: KeyboardEvent) {
    if (event.key === "Enter" && result?.mode === "search" && result.hits.length > 0) {
      location.hash = drugHash(result.hits[0].drug_id);
    }
  }
</script>

<h1>{tr("startTitle")}</h1>
<p class="lede mt">{tr("startLede", { n: summary.roster_size })}</p>

<div class="search-box">
  <label for="q">{tr("searchLabel")}</label>
  <input id="q" type="search" autocomplete="off" spellcheck="false" bind:value={query} onkeydown={onEnter} aria-describedby="q-hint" />
  <p class="small" id="q-hint">{tr("searchHint")}</p>
</div>

<p class="promo small mt"><a href={replayHash()}>{tr("replayPromoLink")}</a>. {tr("replayPromo")}</p>

<section class="panel own-list mt" aria-labelledby="tools-h">
  <div class="panel-head"><h2 id="tools-h">{tr("startToolsTitle")}</h2></div>
  <div class="panel-body own-body">
    <p>{tr("startToolsBody")}</p>
    <div class="own-actions">
      <a class="btn" href={portfolioHash()}>{tr("startToolsImport")}</a>
      <a class="btn btn-2" href="#/scout">{tr("startToolsScout")}</a>
    </div>
    <p class="small"><a href="#/patent">{tr("startToolsPatent")}</a></p>
  </div>
</section>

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

<style>
  .own-list { max-width: 720px; margin-top: var(--s5); }
  .own-body { display: grid; gap: var(--s3); }
  .own-actions { display: flex; flex-wrap: wrap; gap: var(--s2); }
</style>
