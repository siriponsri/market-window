<script lang="ts">
  import type { Envelope, OrangeBookData } from "../../lib/live/index.ts";
  import { formatDay } from "../../lib/dates.ts";
  import { summariseOrangeBook } from "../../lib/liveDossier.ts";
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
    env: Envelope<OrangeBookData> | null;
    loading: boolean;
    onRetry: () => void;
    printing: boolean;
  } = $props();

  const data = $derived(env?.data ?? null);
  const rows = $derived(summariseOrangeBook(data).andaHolders);
</script>

{#snippet table(list: typeof rows)}
  <div class="tablewrap live-tablewrap">
    <table class="live-table live-table-fit">
      <caption class="sr-only">{tr("liveSectionCompetitors")}</caption>
      <thead>
        <tr>
          <th scope="col">{tr("liveColHolder")}</th>
          <th scope="col">{tr("liveColApplication")}</th>
          <th scope="col" class="num">{tr("liveColApproval")}</th>
          <th scope="col">{tr("liveColStrengths")}</th>
        </tr>
      </thead>
      <tbody>
        {#each list as row (row.application)}
          <tr>
            <td><span lang="en">{row.sponsorName}</span></td>
            <td class="live-id">{row.application}</td>
            <td class="num">{row.approvalDate ? formatDay(row.approvalDate, ui.lang) : tr("liveNone")}</td>
            <td class="live-strengths"><span lang="en">{row.strengths.join(", ") || tr("liveNone")}</span></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/snippet}

<section class="panel live-panel" data-testid="live-competitors" aria-labelledby="live-competitors-h">
  <div class="panel-head">
    <h2 id="live-competitors-h">{tr("liveSectionCompetitors")}</h2>
  </div>
  <div class="panel-body">
    {#if env}<SourceLine env={env} />{/if}
    {#if loading}
      <LiveSkeleton rows={4} />
    {:else if !env || !data}
      {#if env}<LiveError env={env} onRetry={onRetry} />{/if}
    {:else}
      <EnvelopeNotices env={env} shown={data.results.length} total={env.total ?? data.total} onRetry={onRetry} />
      {#if rows.length === 0}
        <p class="live-empty" role="status">{tr("liveNoAnda")}</p>
      {:else}
        {@render table(rows.slice(0, 5))}
        {#if rows.length > 5}
          <details class="more live-more" open={printing} data-testid="live-competitors-details">
            <summary>{tr("liveMoreRows", { n: rows.length - 5 })}</summary>
            {@render table(rows.slice(5))}
          </details>
        {/if}
      {/if}
    {/if}
  </div>
</section>
