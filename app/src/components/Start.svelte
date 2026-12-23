<script lang="ts">
  import { onMount } from "svelte";
  import type { Backend, SearchHit, SearchResult } from "../lib/backend.ts";
  import type { PackSummary } from "../lib/view.ts";
  import { nameOf } from "../lib/label.ts";
  import { resolveIngredientChoices } from "../lib/liveDossier.ts";
  import type { RxNavIngredient } from "../lib/live/index.ts";
  import { fetchWatchList, formatMonitorDate, nextRunForItem, type WatchItemView, type WatchListLimits } from "../lib/monitor.ts";
  import { drugHash, liveHash, portfolioHash, replayHash, tr, ui } from "../lib/state.svelte.ts";

  let {
    backend,
    summary,
    packError = "",
    onRetry,
  }: { backend: Backend; summary: PackSummary | null; packError?: string; onRetry: () => void } = $props();

  let query = $state("");
  let prepared = $state<SearchResult | null>(null);
  let queue = $state<SearchResult | null>(null);
  let failure = $state("");
  let live = $state<RxNavIngredient[]>([]);
  let liveBusy = $state(false);
  let liveDone = $state(false);
  let seq = 0;
  let liveSeq = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function runPrepared(q: string) {
    const mine = ++seq;
    try {
      const next = await backend.search(q);
      if (mine !== seq) return;
      if (q.trim()) prepared = next;
      else queue = next;
      failure = "";
    } catch (error) {
      if (mine === seq) failure = error instanceof Error ? error.message : String(error);
    }
  }

  async function runLive(q: string) {
    const mine = ++liveSeq;
    liveBusy = true;
    liveDone = false;
    try {
      const result = await resolveIngredientChoices(q);
      if (mine !== liveSeq) return;
      live = result.ingredients.slice(0, 5);
    } catch {
      if (mine !== liveSeq) return;
      live = [];
    }
    liveBusy = false;
    liveDone = true;
  }

  $effect(() => {
    const q = query;
    if (!summary) return;
    void runPrepared(q);
    clearTimeout(timer);
    live = [];
    liveDone = false;
    liveSeq += 1;
    liveBusy = false;
    if (q.trim().length >= 3) timer = setTimeout(() => void runLive(q.trim()), 450);
    return () => clearTimeout(timer);
  });

  const preparedHits = $derived((query.trim() ? prepared?.hits : []) ?? []);
  const rankHits = $derived(queue?.hits ?? []);
  const isSample = $derived(rankHits.some((hit) => /fictional|sample/i.test(nameOf(hit))));
  const LIVE_DRUGS = ["metformin", "sitagliptin", "atorvastatin", "apixaban"];
  const budgetText = (hit: SearchHit) =>
    hit.budget_24 === "inside" ? tr("budgetInside") : hit.budget_24 === "boundary" ? tr("budgetBoundary") : tr("budgetOutside");

  function onSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (preparedHits.length > 0) location.hash = drugHash(preparedHits[0].drug_id);
    else if (live.length > 0) location.hash = liveHash(live[0].name, query.trim());
  }

  // Monitor state for the side card.
  let watch = $state<{ status: "loading" } | { status: "off" } | { status: "ready"; items: WatchItemView[]; limits: Partial<WatchListLimits> }>({ status: "loading" });
  onMount(() => {
    void (async () => {
      const envelope = await fetchWatchList();
      if (envelope.error || !envelope.data) watch = { status: "off" };
      else watch = { status: "ready", items: envelope.data.items ?? [], limits: envelope.data.limits ?? {} };
    })();
  });
  const nextRun = $derived.by(() => {
    if (watch.status !== "ready") return null;
    const times = watch.items.map((item) => nextRunForItem(item)).filter((value): value is string => Boolean(value));
    times.sort();
    return times[0] ?? null;
  });
  const reported = $derived.by(() => {
    if (watch.status !== "ready") return [] as WatchItemView[];
    const key = (item: WatchItemView) => String(item.lastRunAt ?? item.lastReportDate ?? "");
    return [...watch.items].sort((a, b) => key(b).localeCompare(key(a)));
  });
</script>

<section class="band home-band" aria-labelledby="home-h">
  <svg class="band-motif" viewBox="0 0 520 260" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="hb-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a68" stop-opacity="0"/><stop offset="1" stop-color="#ff7a59" stop-opacity=".55"/></linearGradient>
      <linearGradient id="hb-band" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9fe6d6" stop-opacity=".14"/><stop offset="1" stop-color="#c9b8ff" stop-opacity=".34"/></linearGradient>
    </defs>
    <rect x="330" y="20" width="110" height="210" fill="url(#hb-beam)"/>
    <path d="M150 140 C230 128 300 96 380 84 S490 70 540 66 L540 170 C490 160 430 148 380 142 S230 146 150 140 Z" fill="url(#hb-band)"/>
    <path d="M0 176 C30 160 52 190 84 164 S130 130 150 140" fill="none" stroke="#9fe6d6" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M150 140 C230 128 300 100 380 92 S490 80 540 76" fill="none" stroke="#f6f3fb" stroke-width="2.6" stroke-linecap="round"/>
    <line x1="0" y1="230" x2="520" y2="230" stroke="rgba(210,218,255,.4)" stroke-width="1.5"/>
    <circle cx="150" cy="140" r="4.5" fill="#ff7a59"/>
  </svg>
  <div class="band-inner">
    <h1 id="home-h">{tr("homeBandTitle")}</h1>
    <p class="band-lede"><span>{tr("homeBandLedeA")}</span> <span class="nb">{tr("homeBandLedeB")}</span></p>
    {#if summary}
      <form class="home-search" role="search" onsubmit={onSubmit}>
        <label for="home-q">{tr("homeSearchLabel")}</label>
        <div class="hs-row">
          <svg class="hs-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
          <input id="home-q" type="search" autocomplete="off" spellcheck="false" lang="en" placeholder={tr("homeSearchPh")} bind:value={query} aria-describedby="home-q-hint" aria-controls={query.trim() ? "home-results" : undefined} />
          <button type="submit" class="btn hs-go">{tr("homeSearchGo")}</button>
        </div>
        <p class="band-hint" id="home-q-hint">{tr("homeLiveHint")}</p>
      </form>
      {#if query.trim()}
        <div class="home-results" id="home-results" aria-live="polite">
          <div class="rg">
            <h2>{tr("homeGroupPrepared")}</h2>
            {#if failure}
              <p class="field-msg" role="alert">{failure}</p>
            {:else if preparedHits.length === 0}
              <p class="rg-empty">{tr("homeNoPrepared")}</p>
            {:else}
              <ul>
                {#each preparedHits.slice(0, 5) as hit (hit.drug_id)}
                  <li>
                    <a href={drugHash(hit.drug_id)}><b lang="en">{nameOf(hit)}</b>
                      <span>{tr("colRank")}: {hit.rank_24} / {summary.roster_size}</span></a>
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
          <div class="rg">
            <h2>{tr("homeGroupLive")}</h2>
            {#if query.trim().length < 3}
              <p class="rg-empty">{tr("homeLiveHint")}</p>
            {:else if liveBusy || !liveDone}
              <p class="rg-empty" role="status">{tr("homeLiveSearching")}</p>
            {:else if live.length === 0}
              <p class="rg-empty">{tr("homeLiveNone")}</p>
            {:else}
              <ul>
                {#each live as choice (choice.rxcui)}
                  <li>
                    <a href={liveHash(choice.name, query.trim())}><b lang="en">{choice.name}</b><span>RxCUI {choice.rxcui}</span></a>
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        </div>
      {/if}
    {/if}
  </div>
</section>

{#if summary}
  <div class="home-grid">
    <div class="home-main">
      <section class="home-lead panel" aria-labelledby="rank-h">
        <div class="panel-head">
          <h2 id="rank-h">{tr("homeLiveTitle")}</h2>
        </div>
        <p class="lead-line">{tr("homeLiveLine")}</p>
        <ul class="rank-list">
          {#each LIVE_DRUGS as drug (drug)}
            <li>
              <a class="rk-name" lang="en" href={liveHash(drug, drug)}>{drug}<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
            </li>
          {/each}
        </ul>
      </section>
      {#if rankHits.length > 0}
        <section class="sample panel" aria-labelledby="sample-h">
          <div class="panel-head">
            <h2 id="sample-h">{tr(isSample ? "homeSampleTitle" : "homeGroupPrepared")}</h2>
            <span class="panel-meta">{isSample ? tr("homeSampleTag") : tr("homeRankTitle")}</span>
          </div>
          <ol class="sample-list">
            {#each rankHits as hit (hit.drug_id)}
              <li>
                <a class="sm-name" lang="en" href={drugHash(hit.drug_id)}>{nameOf(hit)}</a>
                <span class="sm-meta">{tr("colRank")}: {hit.rank_24} / {summary.roster_size}</span>
                <span class="sm-budget">{budgetText(hit)}</span>
              </li>
            {/each}
          </ol>
        </section>
      {/if}
    </div>

    <div class="home-side">
      <section class="panel monitor-card" aria-labelledby="mc-h">
        <div class="panel-head"><h2 id="mc-h">{tr("homeMonitorTitle")}</h2></div>
        <div class="panel-body">
          {#if watch.status === "loading"}
            <p class="small" role="status">{tr("liveFetching")}</p>
          {:else if watch.status === "off"}
            <p>{tr("homeMonitorOff")}</p>
          {:else}
            <p class="mc-big">{tr("homeMonitorUsed", { n: watch.limits.activeCount ?? watch.items.length, max: watch.limits.maxActive ?? 10 })}</p>
            {#if reported.length === 0}
              <p class="small">{tr("homeMonitorNone2")}</p>
            {:else}
              <ul class="mc-list">
                {#each reported as item (item.id)}
                  <li>
                    <a href={"#/monitor?watch=" + encodeURIComponent(item.id)}>
                      <b lang="en">{item.ingredient}</b>
                      <span>{item.lastReportDate ? tr("homeMonitorLatest", { date: formatMonitorDate(item.lastRunAt ?? item.lastReportDate, ui.lang) }) : tr("homeMonitorNoReport")}</span>
                    </a>
                  </li>
                {/each}
              </ul>
              {#if nextRun}<p class="small">{tr("homeMonitorNext", { time: formatMonitorDate(nextRun, ui.lang) })}</p>{/if}
            {/if}
          {/if}
          <a class="btn btn-2 btn-sm" href="#/monitor">{tr("homeMonitorOpen")}</a>
        </div>
      </section>

      <section class="tasks" aria-labelledby="tasks-h">
        <h2 id="tasks-h">{tr("homeToolsTitle")}</h2>
        <ul>
          <li><a href={portfolioHash()}>{tr("startToolsImport")}</a></li>
          <li><a href="#/scout">{tr("startToolsScout")}</a></li>
          <li><a href="#/patent">{tr("startToolsPatent")}</a></li>
          <li><a href={replayHash()}>{tr("replayPromoLink")}</a></li>
        </ul>
      </section>
    </div>
  </div>
{:else if packError}
  <div class="state" role="alert">
    <h2>{tr("packError")}</h2>
    <p>{tr("packErrorBody")} <code>{packError}</code></p>
    <button type="button" class="btn" onclick={onRetry}>{tr("retry")}</button>
  </div>
{/if}

<p class="icon-credit">Icons: Font Awesome Free 7.3.1 (CC BY 4.0), fonticons.com</p>

<style>
  .home-band { padding: var(--s6) var(--s6) var(--s5); min-height: 260px; }
  .band-motif { position: absolute; right: 0; top: 0; height: 100%; width: auto; max-width: 42%; pointer-events: none; }
  .band-inner { position: relative; z-index: 1; max-width: 620px; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s3); }
  .band-inner > :global(*) { min-width: 0; }
  .nb { white-space: nowrap; }
  .hs-row { display: flex; align-items: center; gap: 8px; padding: 6px; border-radius: 14px; background: #fff; }
  .hs-icon { width: 22px; height: 22px; margin-left: 10px; color: #5c626c; flex: none; }
  .hs-row input { flex: 1 1 0; width: 0; min-width: 0; min-height: 48px; border: 0; background: transparent; padding: 0 6px; font-size: 1.125rem; color: #1f2328; }
  .hs-row input:focus-visible { outline: none; }
  .hs-row:focus-within { box-shadow: 0 0 0 3px #ff7a59; }
  .hs-go { flex: none; min-height: 48px; padding: 0 22px; background: #b23e30; color: #fff; }
  :global(html[lang="th"]) .home-band h1 { line-height: 1.4; }
  .home-band h1 { margin: 0; font-size: clamp(1.9rem, 2.4vw + 0.8rem, 2.9rem); line-height: 1.15; }
  .band-lede { margin: 0; color: #dfe3f7; font-size: var(--t-lg); }
  .home-search { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .home-search label { font-weight: 700; color: #f6f3fb; }
    .band-hint { margin: 0; color: #c9cfea; font-size: var(--t-sm); }
  .home-results { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s3); padding: var(--s3); border-radius: 12px; background: #fff; color: #1f2328; box-shadow: 0 24px 60px -24px rgba(0, 0, 0, 0.6); }
  :global(:root[data-theme="dark"]) .home-results { background: #1d1f26; color: #f3eef1; }
  .rg { display: grid; gap: 6px; align-content: start; min-width: 0; }
  .rg h2 { margin: 0; font-size: var(--t-sm); font-weight: 700; color: var(--muted); }
  .rg ul { display: grid; gap: 2px; }
  .rg a { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; align-items: center; min-height: 44px; padding: 6px 10px; border-radius: 8px; color: inherit; text-decoration: none; }
  .rg a:hover { background: var(--select); }
  .rg a b { font-weight: 700; }
  .rg a span { color: var(--muted); font-size: var(--t-sm); }
  .rg-empty { margin: 0; color: var(--muted); }

  .home-grid { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: var(--s5); margin-top: var(--s5); align-items: start; }
  .home-main { display: grid; gap: var(--s4); min-width: 0; }
  .lead-line { margin: 0; padding: var(--s3) var(--s4) 0; color: var(--ink-2); }
  .sample-list { display: grid; }
  .sample-list li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 var(--s3); padding: 10px var(--s4); border-bottom: 1px solid var(--line); }
  .sample-list li:last-child { border-bottom: 0; }
  .sm-name { font-weight: 700; }
  .sm-meta { justify-self: end; color: var(--ink-2); font-weight: 600; }
  .sm-budget { grid-column: 1 / -1; color: var(--muted); font-size: var(--t-sm); }
  .mc-list { display: grid; width: 100%; }
  .mc-list li { border-top: 1px solid var(--line); }
  .mc-list a { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; align-items: center; min-height: 48px; text-decoration: none; color: var(--ink); }
  .mc-list a:hover b { text-decoration: underline; }
  .mc-list span { color: var(--muted); font-size: var(--t-sm); }
  .rank-list { display: grid; }
  .rank-list li { border-bottom: 1px solid var(--line); }
  .rank-list li:last-child { border-bottom: 0; }
  .rk-name { display: flex; align-items: center; justify-content: space-between; min-height: 60px; padding: 0 var(--s4); color: var(--ink); font-size: 1.25rem; font-weight: 600; text-decoration: none; }
  .rk-name:hover { color: var(--link); }
  .rk-name svg { width: 20px; height: 20px; flex: none; color: var(--muted); transition: transform 0.4s var(--ease); }
  .rk-name:hover svg { transform: translateX(4px); }
  .home-side { display: grid; gap: var(--s5); }
  .monitor-card .panel-body { display: grid; gap: var(--s2); justify-items: start; }
  .mc-big { margin: 0; font-size: var(--t-xl); font-weight: 700; color: var(--head); line-height: 1.2; }
  .tasks h2 { margin: 0 0 var(--s2); font-size: var(--t-md); color: var(--muted); font-weight: 700; }
  .tasks ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .tasks a { display: inline-flex; align-items: center; min-height: 36px; font-weight: 600; }
  .icon-credit { margin-top: var(--s5); color: var(--muted); font-size: 14px; }
  @media (max-width: 1100px) { .home-grid { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 700px) {
    .home-band { padding: var(--s5) var(--s4); }
    .home-results { grid-template-columns: minmax(0, 1fr); }
    .band-motif { display: none; }
  }
</style>
