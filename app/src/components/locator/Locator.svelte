<script lang="ts">
  import PageHeader from "../PageHeader.svelte";
  import { onMount } from "svelte";
  import { formatDay } from "../../lib/dates.ts";
  import { drugHash, moduleShown, tr, ui } from "../../lib/state.svelte.ts";
  import type { Key } from "../../lib/i18n.ts";
  import { unresolvedCount } from "../../lib/locator/contract.ts";
  import { syntheticBundle } from "../../lib/edition/synthetic.svelte.ts";
  import { REAL } from "../../lib/locator/real.ts";
  import { locSource } from "../../lib/locator/source.svelte.ts";

  // Dossier evidence locator route (#/drug/<id>/locator). It shows a claim split into limitations, the
  // ranked candidate passages for each, and an explicit unresolved state. The default is a real sample:
  // FiNE-Patents TRAIN claims with Engine 2 predictions (CC BY 4.0, attribution shown). The synthetic
  // example stays available because it is the one bound to the synthetic dossier edition. The counsel
  // notice is always shown.
  let { id }: { id: string } = $props();

  const synthetic = $derived(locSource.which === "synthetic");
  const bundle = $derived(synthetic ? syntheticBundle() : null);
  const real = REAL;
  let onlyUnresolved = $state(false);

  onMount(() => {
    document.title = `${tr("modLocator")} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });

  const CHECKS: Key[] = ["locCheck1", "locCheck2", "locCheck3", "locCheck4", "locCheck5"];
  const pick = (which: "real" | "synthetic") => (locSource.which = which);
  const failure = $derived(synthetic ? (bundle && !bundle.ok ? bundle.errors : null) : real.ok ? null : real.errors);
  const pack = $derived(synthetic ? (bundle?.ok ? bundle.pack : null) : real.ok ? (real.packs[locSource.index] ?? real.packs[0]) : null);
  const edition = $derived(bundle?.ok ? bundle.edition : null);
  const binding = $derived(bundle?.ok ? bundle.binding : null);
  const withheld = $derived(synthetic && binding !== null && binding.state !== "current");
  const shown = $derived(pack ? pack.claim.limitations.filter((l) => !onlyUnresolved || l.status === "UNRESOLVED_LIMITATION") : []);
  const unresolved = $derived(pack ? unresolvedCount(pack) : 0);
  // A hash link would change the route, so the jump moves focus to the section directly.
  function jump(index: number) {
    const el = document.getElementById(`loc-${index}`);
    el?.focus();
    el?.scrollIntoView({ block: "start" });
  }
  const kind = (k: string) => tr(`locKind_${k}` as Key);
</script>

<PageHeader title={tr("locTitle")}>
  {#snippet pretitle()}<nav class="crumb" aria-label={tr("crumbLabel")}><a href="#/">{tr("navDossiers")}</a><span aria-hidden="true">/</span><a href={drugHash(id)}>{tr("modOverview")}</a><span aria-hidden="true">/</span><span>{tr("modLocator")}</span></nav>{/snippet}
</PageHeader>

<section class="panel rp-panel loc-entry" aria-labelledby="loc-entry-h">
  <div class="panel-head">
    <h2 id="loc-entry-h">{tr("locEntryTitle")}</h2>
  </div>
  <div class="panel-body loc-entry-body">
    {#if pack}
      <p class="loc-scope" data-testid="loc-scope">{synthetic ? tr("locScopeSynthetic") : tr("locScopeReal")}</p>
    {/if}

    <div class="loc-entry-controls">
      {#if !synthetic && real.ok}
        <label class="loc-pick" for="loc-claim-select">
          <span>{tr("locPick")}</span>
          <select id="loc-claim-select" data-testid="loc-claim-select" value={locSource.index} onchange={(e) => (locSource.index = Number(e.currentTarget.value))}>
            {#each real.packs as p, i (p.claim.id)}<option value={i}>{p.claim.id}</option>{/each}
          </select>
        </label>
      {/if}
      <div class="chips rp-noprint" role="group" aria-label={tr("locSourceLabel")}>
        <button type="button" class="btn btn-2 btn-sm" aria-pressed={!synthetic} onclick={() => pick("real")} data-testid="loc-source-real">{tr("locSourceReal")}</button>
        <button type="button" class="btn btn-2 btn-sm" aria-pressed={synthetic} onclick={() => pick("synthetic")} data-testid="loc-source-synthetic">{tr("locSourceSynthetic")}</button>
      </div>
    </div>

    {#if pack && !synthetic && real.ok}
      <p class="loc-scope-detail">
        <span>{tr("locScopeSplit")}</span>
        <code lang="en" data-testid="loc-split">{real.attribution.split.toUpperCase()}</code>
      </p>
    {/if}
  </div>
</section>

<p class="rp-notice" role="note" data-testid="loc-notice">
  <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
  <span><b>{tr("locNoticeTitle")}.</b> {tr("locNoticeBody")}</span>
</p>

{#if failure || !pack}
  <div class="state rp-state" role="alert">
    <h2><svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>{tr("locErrorTitle")}</h2>
    {#if failure}<ul class="plainlist">{#each failure as error}<li><code>{error}</code></li>{/each}</ul>{/if}
  </div>
{:else if withheld && binding}
  <div class="state rp-state fc-withheld" role="alert" data-testid="loc-withheld">
    <h2><svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>{tr("fcWithheldTitle")}</h2>
    <p>{tr("fcWithheldBody")}</p>
    <ul class="plainlist">{#each binding.reasons as reason}<li lang="en">{reason}</li>{/each}</ul>
    {#if moduleShown(id, "market")}<p><a href={drugHash(id, "market")}>{tr("fcMarketLink")}</a></p>{/if}
  </div>
{:else}
  {#if pack.synthetic}
    <p class="rp-notice" role="note" data-testid="loc-synthetic">
      <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
      <span>{tr("locSyntheticNotice")}</span>
    </p>
  {/if}

  <div class="loc-layout">
    <div class="loc-primary">
      <section class="panel rp-panel" aria-labelledby="loc-claim-h">
        <div class="panel-head">
          <h2 id="loc-claim-h">{tr("locClaimTitle")}</h2>
          <span class="panel-meta" lang="en">{pack.claim.id}</span>
        </div>
        <div class="panel-body">
          <p class="loc-claim" lang="en" data-testid="loc-claim">{pack.claim.text}</p>
          <p class="loc-summary" role="status" data-testid="loc-summary">
            {tr("locSummary", { resolved: pack.claim.limitations.length - unresolved, total: pack.claim.limitations.length, unresolved })}
          </p>
          <ul class="loc-jump" aria-label={tr("locJumpLabel")}>
            {#each pack.claim.limitations as lim (lim.id)}
              <li><button type="button" class="btn btn-2 btn-sm" data-testid="loc-jump" onclick={() => jump(lim.index)}>{tr("locLimitation", { n: lim.index })}</button></li>
            {/each}
          </ul>
          <div class="chips loc-filter">
            <button type="button" class="btn btn-2 btn-sm" aria-pressed={onlyUnresolved} onclick={() => (onlyUnresolved = !onlyUnresolved)} data-testid="loc-filter">
              {onlyUnresolved ? tr("locShowAll") : tr("locOnlyUnresolved")}
            </button>
          </div>
        </div>
      </section>

      {#if !pack.synthetic && real.ok}
        <section class="panel rp-panel" aria-labelledby="loc-real-h" data-testid="loc-real">
          <div class="panel-head">
            <h2 id="loc-real-h">{tr("locRealTitle")}</h2>
            <span class="panel-meta"><code lang="en">{real.attribution.split.toUpperCase()}</code></span>
          </div>
          <div class="panel-body loc-real">
            <p>{tr("locRealBody", { n: real.packs.length })}</p>
            <p class="rp-note">{tr("locLede")}</p>
            <p class="rp-note" data-testid="loc-attribution">
              {tr("locAttribution")}
              <a href={real.attribution.source} lang="en" rel="noreferrer">{real.attribution.owner}, {real.attribution.dataset}</a>,
              <a href={real.attribution.licence_url} lang="en" rel="noreferrer">{real.attribution.licence}</a>.
              {tr("locAttributionChanges")}
            </p>
          </div>
        </section>
      {/if}

      {#each shown as lim (lim.id)}
        <section class="panel rp-panel loc-lim" id="loc-{lim.index}" aria-labelledby="loc-h-{lim.index}" data-testid="loc-limitation" data-status={lim.status} tabindex="-1">
          <div class="panel-head">
            <h2 id="loc-h-{lim.index}">{tr("locLimitation", { n: lim.index })}</h2>
            {#if lim.status === "UNRESOLVED_LIMITATION"}
              <span class="loc-status loc-status-unresolved" data-testid="loc-status">{tr("locUnresolved")}</span>
            {:else}
              <span class="loc-status" data-testid="loc-status">{tr("locResolved")}</span>
            {/if}
          </div>
          <div class="panel-body loc-lim">
            <p class="loc-lim-text" lang="en">{lim.text}</p>
            {#if lim.status === "UNRESOLVED_LIMITATION"}
              <div class="loc-unresolved" data-testid="loc-unresolved">
                <b>{tr("locUnresolved")}</b>
                <span>{tr("locUnresolvedBody")}</span>
              </div>
            {:else}
              <p class="loc-passages-label">{tr("locPassages")}</p>
              <ol class="loc-passages">
                {#each lim.passages as p (p.rank)}
                  <li class="loc-passage" data-testid="loc-passage">
                    <div class="rp-card-head">
                      <span class="loc-rank">{tr("locRank", { n: p.rank })}</span>
                      <span class="rp-id" lang="en">{p.doc_id}</span>
                    </div>
                    <blockquote class="loc-quote" lang="en">{p.quote}</blockquote>
                    <dl class="loc-meta">
                      <div><dt>{tr("locDoc")}</dt><dd lang="en">{p.doc_id}</dd></div>
                      <div><dt>{tr("locLocator")}</dt><dd><span>{kind(p.locator.kind)}</span> <span lang="en" data-testid="loc-locator">{p.locator.id}</span></dd></div>
                      <div><dt>{tr("locDataset")}</dt><dd lang="en">{p.source_dataset}</dd></div>
                      <div><dt>{tr("locLicence")}</dt><dd lang="en">{p.licence}</dd></div>
                    </dl>
                  </li>
                {/each}
              </ol>
            {/if}
          </div>
        </section>
      {/each}
    </div>

    <aside class="loc-aside">
      <section class="panel rp-panel" aria-labelledby="loc-chk-h">
        <div class="panel-head"><h2 id="loc-chk-h">{tr("locCheckTitle")}</h2><span class="panel-meta">{tr("locCheckMeta")}</span></div>
        <div class="panel-body">
          <ul class="loc-checks" data-testid="loc-checklist">
            {#each CHECKS as key}
              <li><label><input type="checkbox" />{tr(key)}</label></li>
            {/each}
          </ul>
        </div>
      </section>
      <section class="panel rp-panel" aria-labelledby="loc-pack-h">
        <div class="panel-head"><h2 id="loc-pack-h">{tr("locPackTitle")}</h2></div>
        <div class="panel-body">
          <dl class="loc-meta" data-testid="loc-pack">
            <div><dt>{tr("locMethod")}</dt><dd lang="en">{pack.meta.method_version}</dd></div>
            <div><dt>{tr("locRunDate")}</dt><dd>{formatDay(pack.meta.run_date, ui.lang)}</dd></div>
            <div><dt>{tr("locClearance")}</dt><dd data-testid="loc-clearance">{tr("locNo")}</dd></div>
            {#if edition}
              <div><dt>{tr("fcEdition")}</dt><dd lang="en" data-testid="loc-edition">{edition.edition_id}</dd></div>
              <div><dt>{tr("fcAsOf")}</dt><dd>{formatDay(edition.as_of, ui.lang)}</dd></div>
            {/if}
          </dl>
          {#if !pack.synthetic}<p class="rp-note" data-testid="loc-real-limit">{tr("locRealLimit")}</p>{/if}
          {#if moduleShown(id, "market")}<p class="rp-note"><a href={drugHash(id, "market")} data-testid="loc-market-link">{tr("fcMarketLink")}</a></p>{/if}
        </div>
      </section>
    </aside>
  </div>
{/if}

<style>
  .loc-entry {
    margin-bottom: var(--s4);
    border-radius: var(--r-panel);
  }

  .loc-entry-body {
    display: grid;
    gap: var(--s3);
  }

  .loc-scope {
    margin: 0;
    font-size: var(--t-md);
    font-weight: 600;
    line-height: 1.5;
    color: var(--ink);
  }

  .loc-entry-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--s3) var(--s5);
  }

  .loc-pick {
    display: grid;
    gap: var(--s1);
    min-width: min(100%, 20rem);
    font-size: var(--t-md);
    font-weight: 600;
    line-height: 1.45;
    color: var(--ink);
  }

  .loc-pick select {
    width: 100%;
    min-height: 44px;
    padding: 0 var(--s3);
    border: 1px solid var(--ctl);
    border-radius: var(--r-control);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-weight: 400;
  }

  .loc-entry-controls .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2);
    margin: 0;
  }

  .loc-entry-controls .btn,
  .loc-jump .btn,
  .loc-filter .btn {
    min-height: 44px;
    font-size: var(--t-md);
  }

  .loc-entry-controls .btn[aria-pressed="true"] {
    border-color: var(--link);
    background: var(--select);
    color: var(--ink);
    font-weight: 700;
  }

  .loc-scope-detail {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--s2);
    margin: 0;
    font-size: var(--t-md);
    line-height: 1.45;
    color: var(--muted);
  }

  .loc-scope-detail code {
    font-size: var(--t-xs);
    font-weight: 700;
    color: var(--ink-2);
  }

  .rp-notice {
    display: flex;
    align-items: flex-start;
    gap: var(--s2);
    margin: var(--s4) 0;
    padding: var(--s3) var(--s4);
    border: 1px solid var(--amber-line);
    border-radius: var(--r-panel);
    background: var(--amber-bg);
    color: var(--ink);
    font-size: var(--t-md);
    line-height: 1.5;
  }

  .rp-notice .icon {
    flex: none;
    width: 1.125rem;
    height: 1.125rem;
    margin-top: 0.2em;
    color: var(--amber);
  }

  .loc-layout {
    display: grid;
    grid-template-columns: minmax(0, 1.55fr) minmax(18rem, 1fr);
    gap: var(--s5);
    align-items: start;
    margin-top: var(--s4);
  }

  .loc-primary,
  .loc-aside {
    display: grid;
    gap: var(--s4);
    min-width: 0;
  }

  .loc-claim {
    margin: 0;
    font-size: var(--t-lg);
    font-weight: 600;
    line-height: 1.5;
    color: var(--ink);
    overflow-wrap: break-word;
  }

  .loc-summary {
    margin: var(--s3) 0;
    font-size: var(--t-md);
    line-height: 1.5;
    color: var(--ink-2);
  }

  .loc-jump {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2);
    margin: var(--s3) 0;
    padding: 0;
    list-style: none;
  }

  .loc-filter {
    margin: var(--s2) 0 0;
  }

  .loc-lim:focus {
    outline: 2px solid var(--link);
    outline-offset: 2px;
  }

  .loc-status {
    display: inline-block;
    font-size: var(--t-md);
    font-weight: 600;
    line-height: 1.4;
    color: var(--ink-2);
  }

  .loc-status-unresolved {
    color: var(--amber);
  }

  .loc-lim-text {
    margin: 0 0 var(--s3);
    font-size: var(--t-md);
    line-height: 1.6;
    color: var(--ink);
    overflow-wrap: break-word;
  }

  .loc-unresolved {
    display: grid;
    gap: var(--s1);
    padding: var(--s3) var(--s4);
    border: 1px solid var(--amber-line);
    border-radius: var(--r-panel);
    background: var(--amber-bg);
    color: var(--ink);
    font-size: var(--t-md);
    line-height: 1.5;
  }

  .loc-unresolved b {
    font-size: var(--t-md);
    color: var(--amber);
  }

  .loc-passages-label {
    margin: var(--s3) 0 var(--s2);
    font-size: var(--t-md);
    font-weight: 600;
    line-height: 1.45;
    color: var(--ink-2);
  }

  .loc-passages {
    display: grid;
    gap: var(--s4);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .loc-passage {
    padding-top: var(--s4);
    border-top: 1px solid var(--line);
  }

  .loc-passage:first-child {
    padding-top: 0;
    border-top: 0;
  }

  .rp-card-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--s2) var(--s3);
    margin-bottom: var(--s2);
  }

  .loc-rank {
    font-size: var(--t-md);
    font-weight: 700;
    line-height: 1.45;
    color: var(--ink);
  }

  .rp-id {
    font-size: var(--t-xs);
    line-height: 1.45;
    color: var(--muted);
    overflow-wrap: anywhere;
  }

  .loc-quote {
    margin: 0 0 var(--s3);
    padding: var(--s3) var(--s4);
    border: 1px solid var(--line);
    border-radius: var(--r-panel);
    background: var(--surface-2);
    color: var(--ink);
    font-size: var(--t-md);
    line-height: 1.6;
    overflow-wrap: break-word;
  }

  .loc-meta {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
    gap: var(--s3) var(--s4);
    margin: 0;
  }

  .loc-meta > div {
    min-width: 0;
  }

  .loc-meta dt {
    margin: 0 0 2px;
    font-size: var(--t-md);
    font-weight: 600;
    line-height: 1.4;
    color: var(--muted);
  }

  .loc-meta dd {
    margin: 0;
    font-size: var(--t-md);
    line-height: 1.5;
    color: var(--ink);
    overflow-wrap: break-word;
  }

  .loc-real p,
  .loc-aside .panel-body p {
    font-size: var(--t-md);
    line-height: 1.55;
  }

  .rp-note {
    margin: var(--s2) 0 0;
    font-size: var(--t-md);
    line-height: 1.55;
    color: var(--ink-2);
  }

  .loc-checks {
    display: grid;
    gap: var(--s2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .loc-checks label {
    display: flex;
    align-items: flex-start;
    gap: var(--s2);
    font-size: var(--t-md);
    line-height: 1.45;
    color: var(--ink);
    cursor: pointer;
  }

  .loc-checks input {
    flex: none;
    width: 1.125rem;
    height: 1.125rem;
    margin: 0.15rem 0 0;
    accent-color: var(--accent-fill);
  }

  .loc-entry select:focus-visible,
  .loc-entry .btn:focus-visible,
  .loc-jump .btn:focus-visible,
  .loc-filter .btn:focus-visible,
  .loc-checks input:focus-visible {
    outline: 2px solid var(--link);
    outline-offset: 2px;
  }

  @media (max-width: 900px) {
    .loc-layout {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 560px) {
    .loc-entry-controls {
      align-items: stretch;
    }

    .loc-pick {
      min-width: 0;
    }

    .loc-entry-controls .chips {
      display: grid;
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
