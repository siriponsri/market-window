<script lang="ts">
  import type { Envelope, OrangeBookData, TrialsData } from "../../lib/live/index.ts";
  import { formatDay } from "../../lib/dates.ts";
  import { summariseOrangeBook, summariseTrials } from "../../lib/liveDossier.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";
  import SourceLine from "./SourceLine.svelte";
  import LiveSkeleton from "./LiveSkeleton.svelte";
  import LiveError from "./LiveError.svelte";
  import EnvelopeNotices from "./EnvelopeNotices.svelte";

  let {
    orange,
    trials,
    orangeLoading,
    trialsLoading,
    onRetryOrange,
    onRetryTrials,
  }: {
    orange: Envelope<OrangeBookData> | null;
    trials: Envelope<TrialsData> | null;
    orangeLoading: boolean;
    trialsLoading: boolean;
    onRetryOrange: () => void;
    onRetryTrials: () => void;
  } = $props();

  const loading = $derived(orangeLoading || trialsLoading);
  const ob = $derived(summariseOrangeBook(orange?.data ?? null));
  const ts = $derived(summariseTrials(trials?.data ?? null));
  const empty = $derived(
    !orangeLoading &&
      !trialsLoading &&
      orange?.data !== null &&
      orange?.data !== undefined &&
      trials?.data !== null &&
      trials?.data !== undefined &&
      orange.data.results.length === 0 &&
      trials.data.studies.length === 0,
  );
</script>

<section class="panel live-panel" data-testid="live-facts" aria-labelledby="live-facts-h">
  <div class="panel-head">
    <h2 id="live-facts-h">{tr("liveSectionFacts")}</h2>
  </div>
  <div class="panel-body">
    {#if orange}<SourceLine env={orange} />{/if}
    {#if trials}<SourceLine env={trials} />{/if}
    {#if loading}
      <LiveSkeleton rows={5} />
    {:else}
      {#if orange?.error && !orange.data}
        <LiveError env={orange} onRetry={onRetryOrange} />
      {:else if orange?.error && orange.data}
        <EnvelopeNotices env={orange} onRetry={onRetryOrange} />
      {/if}
      {#if trials?.error && !trials.data}
        <LiveError env={trials} onRetry={onRetryTrials} />
      {:else if trials?.error && trials.data}
        <EnvelopeNotices env={trials} onRetry={onRetryTrials} />
      {/if}
      {#if empty}
        <p class="live-empty" role="status">{tr("liveEmptyFacts")}</p>
      {:else}
        <dl class="live-facts">
          <div class="live-fact">
            <dt>{tr("liveFactRld")}</dt>
            <dd>
              {#if ob.rld}
                <span lang="en">{ob.rld.brandName}</span> ({ob.rld.application})
                {#if ob.rld.strengths.length > 0}
                  <small lang="en">{ob.rld.strengths.join(", ")}</small>
                {/if}
              {:else if orange?.data}
                {tr("liveFactRldNone")}
              {:else}
                {tr("liveUnavailable")}
              {/if}
            </dd>
          </div>
          <div class="live-fact">
            <dt>{tr("liveFactAndaHolders")}</dt>
            <dd>{orange?.data ? ob.approvedAndaHolderCount : tr("liveUnavailable")}</dd>
          </div>
          <div class="live-fact">
            <dt>{tr("liveFactEarliestExpiry")}</dt>
            <dd>
              {#if orange?.data}
                {ob.earliestExpiry ? formatDay(ob.earliestExpiry, ui.lang) : tr("liveNone")}
              {:else}
                {tr("liveUnavailable")}
              {/if}
            </dd>
          </div>
          <div class="live-fact">
            <dt>{tr("liveFactLatestExpiry")}</dt>
            <dd>
              {#if orange?.data}
                {ob.latestExpiry ? formatDay(ob.latestExpiry, ui.lang) : tr("liveNone")}
              {:else}
                {tr("liveUnavailable")}
              {/if}
            </dd>
          </div>
          <div class="live-fact">
            <dt>{tr("liveFactRecruiting")}</dt>
            <dd>{trials?.data && ts.recruitingCount !== null ? ts.recruitingCount : tr("liveUnavailable")}</dd>
          </div>
        </dl>
      {/if}
    {/if}
  </div>
</section>
