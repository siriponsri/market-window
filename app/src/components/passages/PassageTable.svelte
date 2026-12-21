<script lang="ts">
  import type { RankedPassage } from "../../lib/passages/rank.ts";
  import { t3c } from "../../lib/strings/live3c.ts";
  import HighlightedPassage from "./HighlightedPassage.svelte";

  let { rows }: { rows: RankedPassage[] } = $props();

  function scoreText(score: number): string {
    return score.toFixed(4);
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  class="tablewrap psg-tablewrap"
  tabindex="0"
  role="region"
  aria-label={t3c("psgTableLabel")}
  data-testid="psg-tablewrap"
>
  <table class="psg-table" data-testid="psg-table">
    <caption class="sr-only">{t3c("psgTableCaption")}</caption>
    <thead>
      <tr>
        <th scope="col" class="num">{t3c("psgColRank")}</th>
        <th scope="col">{t3c("psgColLocator")}</th>
        <th scope="col">{t3c("psgColPassage")}</th>
        <th scope="col">{t3c("psgColStatus")}</th>
        <th scope="col" class="num">{t3c("psgColScore")}</th>
      </tr>
    </thead>
    <tbody>
      {#each rows as row (`${row.rank}-${row.locator}`)}
        <tr data-testid="psg-row">
          <th scope="row" class="num psg-rank">{row.rank}</th>
          <td class="psg-locator" lang="en">{row.locator}</td>
          <td class="psg-passage">
            <HighlightedPassage text={row.text} terms={row.matchedTerms} />
          </td>
          <td class="psg-status">{t3c("psgUnverified")}</td>
          <td class="num psg-score">{scoreText(row.score)}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .psg-tablewrap {
    margin-top: 0;
    min-width: 0;
    max-width: 100%;
    border: 1px solid var(--line);
    border-radius: var(--r-control);
  }
  /* The shared mobile rule hides generic .tablewrap for card layouts; keep the passage
     table visible and scrollable inside its own region. */
  :global(.psg-page) .psg-tablewrap {
    display: block;
  }
  .psg-tablewrap:focus-visible {
    outline: 2px solid var(--accent-fill);
    outline-offset: 2px;
  }
  .psg-table {
    min-width: 680px;
    width: 100%;
    border-collapse: collapse;
  }
  .psg-table th {
    white-space: nowrap;
  }
  .psg-rank {
    width: 56px;
    font-variant-numeric: tabular-nums;
  }
  .psg-locator {
    width: 112px;
    white-space: nowrap;
    font-family: ui-monospace, "Cascadia Mono", Consolas, monospace;
    font-size: var(--t-xs);
    font-weight: 600;
  }
  .psg-passage {
    min-width: 280px;
    line-height: 1.5;
  }
  .psg-status {
    width: 150px;
    color: var(--muted);
  }
  .psg-score {
    width: 96px;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
</style>
