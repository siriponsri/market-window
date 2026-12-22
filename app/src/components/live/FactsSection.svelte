<script lang="ts">
  import type { Envelope, OrangeBookData, TrialsData } from "../../lib/live/index.ts";
  import { formatDay } from "../../lib/dates.ts";
  import { formatFetchTime, nextPatentExpiry, summariseOrangeBook, summariseTrials } from "../../lib/liveDossier.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";
  import SourceLine from "./SourceLine.svelte";
  import LiveSkeleton from "./LiveSkeleton.svelte";
  import LiveError from "./LiveError.svelte";
  import EnvelopeNotices from "./EnvelopeNotices.svelte";

  let {
    ingredient,
    typedName,
    newest,
    orange,
    trials,
    orangeLoading,
    trialsLoading,
    onRetryOrange,
    onRetryTrials,
  }: {
    ingredient: string;
    typedName: string;
    newest: string | null;
    orange: Envelope<OrangeBookData> | null;
    trials: Envelope<TrialsData> | null;
    orangeLoading: boolean;
    trialsLoading: boolean;
    onRetryOrange: () => void;
    onRetryTrials: () => void;
  } = $props();

  const loading = $derived(orangeLoading || trialsLoading);
  const ob = $derived(summariseOrangeBook(orange?.data ?? null));
  const nextExpiry = $derived(nextPatentExpiry(ob.patents, new Date().toISOString().slice(0, 10)));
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
  const day = (value: string | null | undefined) => (value ? formatDay(value, ui.lang) : tr("liveNone"));
</script>

<section class="sum" data-testid="live-facts" aria-labelledby="live-facts-h">
  <p class="sum-crumb">
    <span class="live-mode-label">{tr("liveModeLabel")}</span>
    <a href="#/">{tr("liveBackToPacks")}</a>
  </p>
  <h1 id="live-facts-h" lang="en">{ingredient}</h1>
  <p class="sum-sub">
    {#if ob.rld}
      <span lang="en"><b>{ob.rld.brandName}</b> ({ob.rld.application})</span>
      {#if ob.rld.strengths.length > 0}<span lang="en" class="sum-str">{ob.rld.strengths.join(", ")}</span>{/if}
    {:else if orange?.data}
      <span>{tr("liveFactRldNone")}</span>
    {/if}
  </p>
  <p class="sum-meta">
    <span>{tr("liveTypedName", { name: typedName })}</span>
    <span>{newest ? tr("liveNewestFetch", { time: newest }) : tr("liveFetching")}</span>
  </p>

  {#if loading}
    <LiveSkeleton rows={3} />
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
      <dl class="sum-figs">
        <div class="fig fig-1">
          <dt>{tr("liveFactAndaHolders")}</dt>
          <dd>{orange?.data ? ob.approvedAndaHolderCount : tr("liveUnavailable")}</dd>
        </div>
        <div class="fig fig-2">
          <dt>{tr("liveFactNextExpiry")}</dt>
          <dd>{!orange?.data ? tr("liveUnavailable") : nextExpiry || ob.patents.length === 0 ? day(nextExpiry) : tr("liveFactNoUpcomingExpiry")}</dd>
        </div>
        <div class="fig fig-3">
          <dt>{tr("liveFactLatestExpiry")}</dt>
          <dd>{orange?.data ? day(ob.latestExpiry) : tr("liveUnavailable")}</dd>
        </div>
        <div class="fig fig-3">
          <dt>{tr("liveFactRecruiting")}</dt>
          <dd>{trials?.data && ts.recruitingCount !== null ? ts.recruitingCount : tr("liveUnavailable")}</dd>
        </div>
      </dl>
    {/if}
  {/if}
  <div class="sum-sources">
    {#if orange}<SourceLine env={orange} />{/if}
    {#if trials}<SourceLine env={trials} />{/if}
  </div>
</section>

<style>
  .sum { display: grid; gap: var(--s2); padding: var(--s5) var(--s5) var(--s4); background: var(--surface); border: 1px solid color-mix(in srgb, var(--line) 75%, transparent); border-radius: 20px; box-shadow: 0 1px 2px rgba(20,24,40,.04), 0 30px 60px -36px rgba(20,24,40,.2); }
  .sum-crumb { margin: 0; display: flex; gap: var(--s3); flex-wrap: wrap; color: var(--muted); font-size: var(--t-sm); }
  .sum-crumb a { font-weight: 600; }
  .sum h1 { margin: 0; font-size: clamp(2.2rem, 3vw + 1rem, 3.6rem); line-height: 1.05; letter-spacing: -0.015em; }
  .sum-sub { margin: 0; display: flex; flex-wrap: wrap; gap: 2px var(--s3); font-size: var(--t-lg); color: var(--ink-2); }
  .sum-sub b { color: var(--head); }
  .sum-str { color: var(--muted); font-size: var(--t-md); }
  .sum-meta { margin: 0; display: flex; flex-wrap: wrap; gap: 2px var(--s4); color: var(--muted); font-size: var(--t-sm); }
  .sum-figs { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 1fr); gap: var(--s4); margin: var(--s3) 0 0; padding-top: var(--s4); border-top: 1px solid var(--line); }
  /* Label row and figure row are shared, so a two-line label does not push its figure out of line. */
  .fig { display: grid; grid-row: span 2; grid-template-rows: subgrid; row-gap: 4px; align-items: baseline; }
  .fig dt { color: var(--ink-2); font-size: var(--t-sm); font-weight: 600; }
  .fig dd { margin: 0; font-weight: 700; color: var(--head); line-height: 1.05; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .fig-1 dd { font-size: clamp(2.6rem, 3.4vw + 1rem, 4.2rem); color: var(--brand); }
  .fig-2 dd { font-size: clamp(1.7rem, 1.8vw + 0.9rem, 2.4rem); }
  .fig-3 dd { font-size: var(--t-xl); }
  .sum-sources { display: flex; flex-wrap: wrap; gap: 0 var(--s5); margin-top: var(--s2); }
  @media (max-width: 900px) {
    .sum { padding: var(--s4); }
    .sum-figs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
