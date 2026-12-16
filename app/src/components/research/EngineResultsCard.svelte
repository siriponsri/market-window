<script lang="ts">
  import { flushSync } from "svelte";
  import { formatDay } from "../../lib/dates.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";

  // Measured results for Engine 2 on FiNE-Patents official TEST (932 claims, scored once on 10 December
  // 2026). The figures are fixed numbers from that single scoring, not a live read. The bars share one
  // axis from 0 to 30 so the 397B system is visibly higher. External figures are published references,
  // not runs of ours, and the card says so.
  const AXIS = 30;
  type Row = { key: "erBase" | "erEngine" | "erPub8b" | "erPub397b"; value: number; kind: "measured" | "reference" };
  const rows: Row[] = [
    { key: "erBase", value: 17.46, kind: "measured" },
    { key: "erEngine", value: 20.54, kind: "measured" },
    { key: "erPub8b", value: 17.4, kind: "reference" },
    { key: "erPub397b", value: 27.4, kind: "reference" },
  ];

  // The study is general evidence, not a result about the selected case. It starts closed and
  // opens for print so the printed record stays complete. A reader's open state is restored
  // after print.
  let open = $state(false);
  let printing = $state(false);
  let prePrintOpen = false;
  function setPrinting(next: boolean) {
    if (printing === next) return;
    printing = next;
    if (next) {
      prePrintOpen = open;
      if (!open) {
        open = true;
        flushSync();
      }
    } else {
      open = prePrintOpen;
      prePrintOpen = false;
    }
  }
  $effect(() => {
    const media = window.matchMedia("print");
    // Reading the already-matching media here keeps the first render complete without calling
    // flushSync from inside the effect.
    if (media.matches) {
      printing = true;
      prePrintOpen = false;
      open = true;
    }
    const before = () => setPrinting(true);
    const after = () => setPrinting(false);
    const change = (e: MediaQueryListEvent) => setPrinting(e.matches);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    media.addEventListener("change", change);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
      media.removeEventListener("change", change);
    };
  });
</script>

<details class="er-disclosure" data-testid="er-disclosure" bind:open={open}>
  <summary class="er-summary">{tr("erDisclosure")}</summary>
  <section class="panel rp-panel er" aria-labelledby="er-h" data-testid="er-card">
    <div class="panel-head">
      <h2 id="er-h">{tr("erTitle")}</h2>
      <span class="panel-meta">{tr("erMeta", { date: formatDay("2026-12-10", ui.lang) })}</span>
    </div>
    <div class="panel-body er-body">
      <p class="er-plain" data-testid="er-plain">{tr("erPlain")}</p>
      <p class="er-gain" data-testid="er-gain"><b>{tr("erGain")}</b></p>
      <ul class="er-rows" data-testid="er-rows" aria-label={tr("erRowsLabel")}>
        {#each rows as row (row.key)}
          <li class="er-row" data-kind={row.kind} data-testid="er-row">
            <span class="er-name">{tr(row.key)}</span>
            <span class="er-value" lang="en">{row.value.toFixed(2)}</span>
            <span class="er-track" aria-hidden="true"><span class="er-fill" style="width: {(row.value / AXIS) * 100}%"></span></span>
            <span class="tag {row.kind === 'measured' ? 'tag-observed' : 'tag-gap'} er-tag">{tr(row.kind === "measured" ? "erKindMeasured" : "erKindReference")}</span>
          </li>
        {/each}
      </ul>
      <p class="small">{tr("erAxis")}</p>
      <p class="asof rp-notice er-limit" role="note" data-testid="er-limit">
        <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
        <span>{tr("erLimit")}</span>
      </p>
      <p class="small"><a href="https://github.com/boschresearch/fine-patents/tree/33b4fc8a6e5871541a0e6c3997c17842c669e910" lang="en" rel="noreferrer">FiNE-Patents, Bosch Research (CC BY 4.0)</a></p>
    </div>
  </section>
</details>

<style>
  .er-disclosure {
    margin: var(--s4) 0;
  }
  .er-summary {
    display: list-item;
    min-height: 44px;
    margin: 0 0 var(--s3);
    padding: var(--s2) var(--s1);
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    border-radius: var(--r-control);
    color: var(--ink);
    font-size: var(--t-md);
    font-weight: 600;
    line-height: 1.45;
    letter-spacing: 0;
    cursor: pointer;
  }
  .er-summary:hover {
    color: var(--link);
  }
  .er-summary:focus-visible {
    outline: 2px solid var(--link);
    outline-offset: 2px;
  }
  .er-disclosure:not([open]) > .er-summary {
    margin-bottom: 0;
  }
  .er-row,
  .er-name,
  .er-value,
  .er-tag,
  .er .small,
  .er-limit {
    font-size: var(--t-md);
  }
  .er-tag {
    padding: 0;
    border-radius: 0;
    background: transparent;
    color: var(--ink-2);
    font-weight: 600;
  }
  .er-tag.tag-gap {
    color: var(--amber);
  }
  @media print {
    .er-disclosure {
      margin: var(--s4) 0;
    }
  }
</style>
