<script lang="ts">
  import type { Envelope, TrialsData, TrialRecord } from "../../lib/live/index.ts";
  import {
    formatTrialDate,
    humaniseCode,
    summariseTrials,
    trialPhaseKey,
    trialStatusKey,
  } from "../../lib/liveDossier.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";
  import SourceLine from "./SourceLine.svelte";
  import LiveSkeleton from "./LiveSkeleton.svelte";
  import LiveError from "./LiveError.svelte";
  import EnvelopeNotices from "./EnvelopeNotices.svelte";

  let {
    env,
    loading,
    onRetry,
    printing,
  }: {
    env: Envelope<TrialsData> | null;
    loading: boolean;
    onRetry: () => void;
    printing: boolean;
  } = $props();

  const data = $derived(env?.data ?? null);
  const rows = $derived(summariseTrials(data).trials);

  function phaseText(phases: string[]): string {
    if (phases.length === 0) return tr("liveNone");
    return phases
      .map((phase) => {
        const key = trialPhaseKey(phase);
        return key ? tr(key) : humaniseCode(phase);
      })
      .join(", ");
  }
  function statusText(status: string): string {
    const key = trialStatusKey(status);
    return key ? tr(key) : humaniseCode(status) || tr("liveNone");
  }
  function dateText(value: string | null): string {
    return formatTrialDate(value, ui.lang) || tr("liveNone");
  }
  function isRecruiting(trial: TrialRecord): boolean {
    return trial.status.trim().toUpperCase() === "RECRUITING";
  }
</script>

{#snippet trialsTable()}
  <div class="tablewrap live-tablewrap">
    <table class="live-table">
      <caption class="sr-only">{tr("liveSectionScientific")}</caption>
      <thead>
        <tr>
          <th scope="col">{tr("liveColTrial")}</th>
          <th scope="col">{tr("liveColPhase")}</th>
          <th scope="col">{tr("liveColStatus")}</th>
          <th scope="col">{tr("liveColSponsor")}</th>
          <th scope="col" class="num">{tr("liveColStart")}</th>
          <th scope="col" class="num">{tr("liveColUpdated")}</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as trial (trial.nctId)}
          <tr>
            <td class="live-trial-cell">
              <a href={trial.url} target="_blank" rel="noopener noreferrer" aria-label={tr("liveOpenTrial", { nct: trial.nctId })}>{trial.nctId}</a>
              <span class="live-trial-title" lang="en">{trial.title}</span>
            </td>
            <td>{phaseText(trial.phases)}</td>
            <td class="live-status" data-recruiting={isRecruiting(trial) ? "yes" : undefined}>{statusText(trial.status)}</td>
            <td><span lang="en">{trial.sponsor || tr("liveNone")}</span></td>
            <td class="num">{dateText(trial.startDate)}</td>
            <td class="num">{dateText(trial.lastUpdatePostDate)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/snippet}

<section class="panel live-panel" data-testid="live-scientific" aria-labelledby="live-scientific-h">
  <div class="panel-head">
    <h2 id="live-scientific-h">{tr("liveSectionScientific")}</h2>
  </div>
  <div class="panel-body">
    {#if env}<SourceLine env={env} />{/if}
    {#if loading}
      <LiveSkeleton rows={5} />
    {:else if !env || !data}
      {#if env}<LiveError env={env} onRetry={onRetry} />{/if}
    {:else}
      <EnvelopeNotices env={env} shown={data.studies.length} total={data.total} onRetry={onRetry} />
      {#if rows.length === 0}
        <p class="live-empty" role="status">{tr("liveTrialsNone")}</p>
      {:else if rows.length > 12}
        <details class="more live-more" open={printing} data-testid="live-trials-details">
          <summary>{tr("liveShowTable", { n: rows.length })}</summary>
          {@render trialsTable()}
        </details>
      {:else}
        {@render trialsTable()}
      {/if}
    {/if}
  </div>
</section>
