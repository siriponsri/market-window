<script lang="ts">
  import { onMount } from "svelte";
  import { formatDay } from "../../lib/dates.ts";
  import { drugHash, tr, ui } from "../../lib/state.svelte.ts";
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

<nav class="crumb" aria-label={tr("crumbLabel")}><a href="#/">{tr("navDossiers")}</a><span aria-hidden="true">/</span><a href={drugHash(id)}>{tr("modOverview")}</a><span aria-hidden="true">/</span><span>{tr("modLocator")}</span></nav>
<h1>{tr("locTitle")}</h1>
<p class="lede rp-lede">{tr("locLede")}</p>

<p class="asof rp-notice" role="note" data-testid="loc-notice">
  <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
  <span><b>{tr("locNoticeTitle")}.</b> {tr("locNoticeBody")}</span>
</p>

<div class="chips rp-noprint" role="group" aria-label={tr("locSourceLabel")}>
  <button type="button" class="btn btn-2 btn-sm" aria-pressed={!synthetic} onclick={() => pick("real")} data-testid="loc-source-real">{tr("locSourceReal")}</button>
  <button type="button" class="btn btn-2 btn-sm" aria-pressed={synthetic} onclick={() => pick("synthetic")} data-testid="loc-source-synthetic">{tr("locSourceSynthetic")}</button>
</div>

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
    <p><a href={drugHash(id, "market")}>{tr("fcMarketLink")}</a></p>
  </div>
{:else}
  {#if pack.synthetic}
    <p class="asof rp-notice" role="note" data-testid="loc-synthetic">
      <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
      <span>{tr("locSyntheticNotice")}</span>
    </p>
  {:else if real.ok}
    <section class="panel rp-panel" aria-labelledby="loc-real-h" data-testid="loc-real">
      <div class="panel-head"><h2 id="loc-real-h">{tr("locRealTitle")}</h2><span class="panel-meta" lang="en">{real.attribution.split.toUpperCase()}</span></div>
      <div class="panel-body loc-real">
        <p>{tr("locRealBody", { n: real.packs.length })}</p>
        <p class="small" data-testid="loc-attribution">
          {tr("locAttribution")}
          <a href={real.attribution.source} lang="en" rel="noreferrer">{real.attribution.owner}, {real.attribution.dataset}</a>,
          <a href={real.attribution.licence_url} lang="en" rel="noreferrer">{real.attribution.licence}</a>.
          {tr("locAttributionChanges")}
        </p>
        <label class="loc-pick" for="loc-claim-select"><span>{tr("locPick")}</span>
          <select id="loc-claim-select" data-testid="loc-claim-select" value={locSource.index} onchange={(e) => (locSource.index = Number(e.currentTarget.value))}>
            {#each real.packs as p, i (p.claim.id)}<option value={i}>{p.claim.id}</option>{/each}
          </select>
        </label>
      </div>
    </section>
  {/if}

  <div class="grid-2">
    <div class="stack">
      <section class="panel rp-panel" aria-labelledby="loc-claim-h">
        <div class="panel-head">
          <h2 id="loc-claim-h">{tr("locClaimTitle")}</h2>
          <span class="panel-meta" lang="en">{pack.claim.id}</span>
        </div>
        <div class="panel-body">
          <p class="loc-claim" lang="en" data-testid="loc-claim">{pack.claim.text}</p>
          <p class="small" role="status" data-testid="loc-summary">
            {tr("locSummary", { resolved: pack.claim.limitations.length - unresolved, total: pack.claim.limitations.length, unresolved })}
          </p>
          <ul class="loc-jump" aria-label={tr("locJumpLabel")}>
            {#each pack.claim.limitations as lim (lim.id)}
              <li><button type="button" class="btn btn-2 btn-sm" data-testid="loc-jump" onclick={() => jump(lim.index)}>{tr("locLimitation", { n: lim.index })}</button></li>
            {/each}
          </ul>
          <div class="chips">
            <button type="button" class="btn btn-2 btn-sm" aria-pressed={onlyUnresolved} onclick={() => (onlyUnresolved = !onlyUnresolved)} data-testid="loc-filter">
              {onlyUnresolved ? tr("locShowAll") : tr("locOnlyUnresolved")}
            </button>
          </div>
        </div>
      </section>

      {#each shown as lim (lim.id)}
        <section class="panel rp-panel loc-lim" id="loc-{lim.index}" aria-labelledby="loc-h-{lim.index}" data-testid="loc-limitation" data-status={lim.status} tabindex="-1">
          <div class="panel-head">
            <h2 id="loc-h-{lim.index}">{tr("locLimitation", { n: lim.index })}</h2>
            {#if lim.status === "UNRESOLVED_LIMITATION"}
              <span class="tag tag-gap" data-testid="loc-status"><svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>{tr("locUnresolved")}</span>
            {:else}
              <span class="tag tag-observed" data-testid="loc-status"><svg class="icon" aria-hidden="true"><use href="#i-check"/></svg>{tr("locResolved")}</span>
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
              <p class="small">{tr("locPassages")}</p>
              <ol class="loc-passages">
                {#each lim.passages as p (p.rank)}
                  <li class="loc-passage" data-testid="loc-passage">
                    <div class="rp-card-head"><span class="tag tag-model">{tr("locRank", { n: p.rank })}</span><span class="rp-id" lang="en">{p.doc_id}</span></div>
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

    <div class="stack">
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
          {#if !pack.synthetic}<p class="small" data-testid="loc-real-limit">{tr("locRealLimit")}</p>{/if}
          <p class="small"><a href={drugHash(id, "market")} data-testid="loc-market-link">{tr("fcMarketLink")}</a></p>
        </div>
      </section>
    </div>
  </div>
{/if}
