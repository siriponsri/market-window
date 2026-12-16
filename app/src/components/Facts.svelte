<script lang="ts">
  import type { DossierView, HorizonView } from "../lib/view.ts";
  import { formatDay } from "../lib/dates.ts";
  import { openCite, tr, ui } from "../lib/state.svelte.ts";
  import { LINKS, REGISTERED } from "../lib/registered.ts";
  import ExtLink from "./ExtLink.svelte";

  let { view }: { view: DossierView } = $props();

  const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
  const citation = (h: HorizonView) => view.citations.find((c) => c.n === h.cite)!;
  const budgetText = (h: HorizonView) =>
    h.budget === "inside" ? tr("budgetInside") : h.budget === "boundary" ? tr("budgetBoundary") : tr("budgetOutside");
</script>

{#snippet who(h: HorizonView)}
  <dd class="who">
    <small>{tr("tagModel")}</small>
    <button
      type="button"
      class="cite"
      aria-expanded={ui.drawer?.n === h.cite}
      aria-label={tr("citeLabel", { n: h.cite })}
      onclick={(e) => openCite(citation(h), e.currentTarget)}>[{h.cite}]</button>
  </dd>
{/snippet}

<section class="panel" aria-labelledby="k-h">
  <div class="panel-head">
    <h2 id="k-h">{tr("factsDetailTitle")}</h2>
    <span class="panel-meta">{view.release.kind === "track_a" ? tr("factsMetaTrackA", { date: formatDay(view.window.cutoff, ui.lang) }) : tr("factsMetaFixture")}</span>
  </div>
  <div class="panel-body">
    <details class="more" data-testid="forecast-details">
      <summary>{tr("forecastSummary")}</summary>
      <dl class="facts">
        {#each view.horizons as h (h.months)}
          <div class="row" data-testid="estimate-{h.months}">
            <dt>{tr("estimateLabel")}<small>{tr("estimateSub", { m: h.months })}</small></dt>
            <dd>{percent(h.m3.calibrated)}</dd>
            {@render who(h)}
          </div>
        {/each}
        {#each view.horizons as h (h.months)}
          <div class="row" data-testid="queue-{h.months}">
            <dt>{tr("queueLabel", { m: h.months })}<small>{tr("queueSub", { c: h.capacity, n: h.roster_size })}</small></dt>
            <dd>
              {tr("rankValue", { r: h.rank, n: h.roster_size })}
              <small>{budgetText(h)}</small>
            </dd>
            {@render who(h)}
          </div>
        {/each}
      </dl>
    </details>
    <details class="more">
      <summary>{tr("testedTitle")}</summary>
      <p>{tr("testedBody", { recall: REGISTERED.recall, precision: REGISTERED.precision, gain: REGISTERED.gain, ci: REGISTERED.gainCi })}</p>
      <ul aria-label={tr("testedLinks")}>
        <li><ExtLink href={LINKS.card}>{tr("linkCard")}</ExtLink></li>
        <li><ExtLink href={LINKS.release}>{tr("linkRelease")}</ExtLink></li>
        <li><ExtLink href={LINKS.registration}>{tr("linkRegistration")}</ExtLink></li>
      </ul>
    </details>
  </div>
</section>
