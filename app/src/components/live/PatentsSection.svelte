<script lang="ts">
  import type { Envelope, OrangeBookData } from "../../lib/live/index.ts";
  import { dayNumber, formatDay } from "../../lib/dates.ts";
  import { summariseOrangeBook, type TimelineEntry } from "../../lib/liveDossier.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";
  import SourceLine from "./SourceLine.svelte";
  import LiveSkeleton from "./LiveSkeleton.svelte";
  import LiveError from "./LiveError.svelte";
  import EnvelopeNotices from "./EnvelopeNotices.svelte";

  // Orange Book numbers can carry a suffix such as "*PED" (paediatric exclusivity); the US patent is the digits.
  function googlePatentsUrl(patentNumber: string): string | null {
    const digits = patentNumber.match(/^\s*(\d{6,8})/)?.[1];
    return digits ? `https://patents.google.com/patent/US${digits}` : null;
  }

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
  const summary = $derived(summariseOrangeBook(data));
  const patents = $derived(summary.patents);
  const exclusivities = $derived(summary.exclusivities);
  const timeline = $derived(summary.timeline);

  const timelineInfo = $derived.by(() => {
    if (timeline.length === 0) return null;
    const first = timeline[0].date;
    const last = timeline[timeline.length - 1].date;
    const a = dayNumber(first);
    const b = dayNumber(last);
    const span = b - a;
    const marks = timeline.map((entry) => ({
      ...entry,
      pct: span > 0 ? ((dayNumber(entry.date) - a) / span) * 100 : 50,
    }));
    return { first, last, span, marks };
  });

  function markTitle(entry: TimelineEntry) {
    return `${entry.kind === "patent" ? tr("liveColPatent") : tr("liveExclusivityTitle")}: ${entry.label}`;
  }
</script>

{#snippet patentsTable(list: typeof patents)}
  <div class="tablewrap live-tablewrap">
    <table class="live-table">
      <caption class="sr-only">{tr("liveSectionPatents")}</caption>
      <thead>
        <tr>
          <th scope="col">{tr("liveColPatent")}</th>
          <th scope="col" class="num">{tr("liveColExpiry")}</th>
          <th scope="col" class="c">{tr("liveColSubstance")}</th>
          <th scope="col" class="c">{tr("liveColProduct")}</th>
          <th scope="col">{tr("liveColUseCode")}</th>
        </tr>
      </thead>
      <tbody>
        {#each list as patent (patent.patentNumber)}
          <tr>
            <td class="live-id">
              {#if googlePatentsUrl(patent.patentNumber)}
                <a href={googlePatentsUrl(patent.patentNumber)} target="_blank" rel="noopener noreferrer" aria-label={tr("livePatentGoogle", { n: patent.patentNumber })}>{patent.patentNumber}</a>
              {:else}
                {patent.patentNumber}
              {/if}
            </td>
            <td class="num">{patent.expirationDate ? formatDay(patent.expirationDate, ui.lang) : tr("liveNone")}</td>
            <td class="c">{patent.drugSubstance ? tr("rpYes") : tr("rpNo")}</td>
            <td class="c">{patent.drugProduct ? tr("rpYes") : tr("rpNo")}</td>
            <td>{patent.useCodes.length > 0 ? patent.useCodes.join(", ") : tr("liveNone")}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/snippet}

<section class="panel live-panel" data-testid="live-patents" aria-labelledby="live-patents-h">
  <div class="panel-head">
    <h2 id="live-patents-h">{tr("liveSectionPatents")}</h2>
  </div>
  <div class="panel-body">
    {#if env}<SourceLine env={env} />{/if}
    {#if loading}
      <LiveSkeleton rows={5} />
    {:else if !env || !data}
      {#if env}<LiveError env={env} onRetry={onRetry} />{/if}
    {:else}
      <EnvelopeNotices env={env} shown={data.results.length} total={env.total ?? data.total} onRetry={onRetry} />
      {#if timelineInfo}
        <h3 class="live-subhead">{tr("liveTimelineTitle")}</h3>
        <div
          class="live-timeline"
          role="img"
          aria-label={tr("liveTimelineLabel", {
            from: formatDay(timelineInfo.first, ui.lang),
            to: formatDay(timelineInfo.last, ui.lang),
            n: timeline.length,
          })}
        >
          <div class="live-tl-track" aria-hidden="true">
            <span class="live-tl-axis"></span>
            {#each timelineInfo.marks as entry (`${entry.kind}-${entry.label}-${entry.date}`)}
              <span class="live-tl-mark" data-kind={entry.kind} style={`left:${entry.pct}%`} title={`${markTitle(entry)} ${formatDay(entry.date, ui.lang)}`}></span>
            {/each}
          </div>
          <div class="live-tl-ends" aria-hidden="true">
            <span>{formatDay(timelineInfo.first, ui.lang)}</span>
            <span>{formatDay(timelineInfo.last, ui.lang)}</span>
          </div>
          <ul class="live-key live-tl-key">
            <li><span class="live-sw live-sw-patent" aria-hidden="true"></span>{tr("liveColPatent")}</li>
            <li><span class="live-sw live-sw-excl" aria-hidden="true"></span>{tr("liveExclusivityTitle")}</li>
          </ul>
        </div>
      {/if}

      {#if patents.length === 0}
        <p class="live-empty" role="status">{tr("livePatentsNone")}</p>
      {:else}
        {@render patentsTable(patents.slice(0, 5))}
        {#if patents.length > 5}
          <details class="more live-more" open={printing} data-testid="live-patents-details">
            <summary>{tr("liveMoreRows", { n: patents.length - 5 })}</summary>
            {@render patentsTable(patents.slice(5))}
          </details>
        {/if}
      {/if}

      <h3 class="live-subhead">{tr("liveExclusivityTitle")}</h3>
      {#if exclusivities.length === 0}
        <p class="small">{tr("liveExclusivitiesNone")}</p>
      {:else}
        {#if exclusivities.length > 5}
          <details class="more live-more" open={printing} data-testid="live-exclusivities-details">
            <summary>{tr("liveMoreRows", { n: exclusivities.length })}</summary>
        <div class="tablewrap live-tablewrap">
          <table class="live-table live-table-compact">
            <caption class="sr-only">{tr("liveExclusivityTitle")}</caption>
            <thead>
              <tr>
                <th scope="col">{tr("liveColCode")}</th>
                <th scope="col" class="num">{tr("liveColExpiry")}</th>
              </tr>
            </thead>
            <tbody>
              {#each exclusivities as item (`${item.code}-${item.expirationDate ?? ""}`)}
                <tr>
                  <td class="live-id">{item.code}</td>
                  <td class="num">{item.expirationDate ? formatDay(item.expirationDate, ui.lang) : tr("liveNone")}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
          </details>
        {:else}
        <div class="tablewrap live-tablewrap">
          <table class="live-table live-table-compact">
            <caption class="sr-only">{tr("liveExclusivityTitle")}</caption>
            <thead>
              <tr>
                <th scope="col">{tr("liveColCode")}</th>
                <th scope="col" class="num">{tr("liveColExpiry")}</th>
              </tr>
            </thead>
            <tbody>
              {#each exclusivities as item (`${item.code}-${item.expirationDate ?? ""}`)}
                <tr>
                  <td class="live-id">{item.code}</td>
                  <td class="num">{item.expirationDate ? formatDay(item.expirationDate, ui.lang) : tr("liveNone")}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {/if}
      {/if}

      <p class="live-note">{tr("livePatentNote")}</p>
    {/if}
  </div>
</section>
