<script lang="ts">
  import type { Envelope, ScmdData } from "../../lib/live/index.ts";
  import { forecastForVmp, formatPeriod, formatPeriodList } from "../../lib/liveDossier.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";
  import SourceLine from "./SourceLine.svelte";
  import LiveSkeleton from "./LiveSkeleton.svelte";
  import LiveError from "./LiveError.svelte";
  import EnvelopeNotices from "./EnvelopeNotices.svelte";
  import LiveMarketChart from "./LiveMarketChart.svelte";

  let {
    env,
    loading,
    onRetry,
    printing,
  }: {
    env: Envelope<ScmdData> | null;
    loading: boolean;
    onRetry: () => void;
    printing: boolean;
  } = $props();

  let selectedCode = $state("");
  const data = $derived(env?.data ?? null);
  const vmps = $derived(data?.vmps ?? []);
  const selected = $derived(vmps.find((vmp) => vmp.snomedCode === selectedCode) ?? vmps[0] ?? null);
  const asOf = $derived(env?.fetchedAt ?? new Date().toISOString());
  const fitted = $derived(selected ? forecastForVmp(selected, asOf) : null);

  $effect(() => {
    const list = vmps;
    if (list.length > 0 && !list.some((vmp) => vmp.snomedCode === selectedCode)) {
      selectedCode = list[0].snomedCode;
    }
  });
</script>

<section class="panel live-panel" data-testid="live-market" aria-labelledby="live-market-h">
  <div class="panel-head">
    <h2 id="live-market-h">{tr("liveSectionMarket")}</h2>
  </div>
  <div class="panel-body">
    {#if env}<SourceLine env={env} />{/if}
    {#if loading}
      <LiveSkeleton rows={6} />
    {:else if !env || !data}
      {#if env}<LiveError env={env} onRetry={onRetry} />{/if}
    {:else if vmps.length === 0}
      <EnvelopeNotices env={env} onRetry={onRetry} />
      <p class="live-empty" role="status">{tr("liveMarketNoVmp")}</p>
    {:else}
      <EnvelopeNotices env={env} onRetry={onRetry} />
      <div class="live-pick-select">
        <label for="live-vmp-select">{tr("liveMarketPick")}</label>
        <select id="live-vmp-select" bind:value={selectedCode} data-testid="live-vmp-select">
          {#each vmps as vmp (vmp.snomedCode)}
            <option value={vmp.snomedCode}>{vmp.name}{vmp.unitName ? ` (${vmp.unitName})` : ""}</option>
          {/each}
        </select>
      </div>
      <p class="live-meta-line">
        {tr("liveMarketLatest", { period: data.latestPeriod ? formatPeriod(data.latestPeriod, ui.lang) : tr("liveNone") })}
      </p>
      {#if data.provisionalMonths.length > 0}
        <p class="live-meta-line">{tr("liveMarketProvisional", { list: formatPeriodList(data.provisionalMonths, ui.lang) })}</p>
      {:else}
        <p class="live-meta-line">{tr("liveMarketFinal")}</p>
      {/if}
      {#if fitted?.ok}
        {#if fitted.forecast.reportingLagMonths !== null}
          <p class="live-meta-line">{tr("liveMarketLag", { n: fitted.forecast.reportingLagMonths })}</p>
        {/if}
      {:else if fitted && !fitted.ok}
        <p class="live-notice live-notice-warn" role="status">
          <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
          <span>{fitted.reason === "short" ? tr("liveNotEnoughSeries") : tr("liveForecastFailed")}</span>
        </p>
      {/if}
      {#if selected}
        <LiveMarketChart
          vmp={selected}
          provisionalMonths={data.provisionalMonths}
          forecast={fitted?.ok ? fitted.forecast : null}
          {printing}
        />
      {/if}
      <p class="live-meta-line live-ref">
        <a href="#/">{tr("liveResearchLink")}</a>
      </p>
    {/if}
  </div>
</section>
