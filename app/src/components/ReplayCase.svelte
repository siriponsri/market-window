<script lang="ts">
  import PageHeader from "./PageHeader.svelte";
  import { onDestroy } from "svelte";
  import type { Backend, ReplayCaseView, ReplayRevealView } from "../lib/backend.ts";
  import type { ReplayCitation } from "../lib/contract.ts";
  import { formatDay } from "../lib/dates.ts";
  import { closeCite, openCite, replayHash, tr, ui } from "../lib/state.svelte.ts";
  import type { Key } from "../lib/i18n.ts";

  let { backend, id }: { backend: Backend; id: string } = $props();

  type Load = { status: "loading" } | { status: "ready"; view: ReplayCaseView } | { status: "missing" } | { status: "error"; message: string };
  type Reveal = null | { status: "loading" } | { status: "ready"; view: ReplayRevealView } | { status: "error"; message: string };
  let loaded = $state<Load>({ status: "loading" });
  let decision = $state<"" | "fto" | "later">("");
  let reveal = $state<Reveal>(null);
  let outcomeHeading: HTMLElement | undefined = $state();
  let seq = 0;

  // A new case starts clean: no decision, no outcome. Leaving the view clears them as well.
  $effect(() => {
    const mine = ++seq;
    const caseId = id;
    loaded = { status: "loading" };
    decision = "";
    reveal = null;
    ui.drawer = null;
    backend
      .replayCase(caseId)
      .then((view) => {
        if (mine === seq) loaded = view ? { status: "ready", view } : { status: "missing" };
      })
      .catch((error) => {
        if (mine === seq) loaded = { status: "error", message: error instanceof Error ? error.message : String(error) };
      });
  });

  onDestroy(() => {
    seq++;
    reveal = null;
    ui.drawer = null;
    ui.drawerAsOf = null;
  });

  $effect(() => {
    document.title =
      loaded.status === "ready" ? `${loaded.view.display_name} | ${tr("replayTitle")} | Market Window` : `${tr("replayTitle")} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });

  async function doReveal() {
    if (!decision || reveal?.status === "loading") return;
    const mine = seq;
    reveal = { status: "loading" };
    try {
      const view = await backend.replayReveal(id);
      if (mine !== seq) return;
      reveal = { status: "ready", view };
      await Promise.resolve();
      outcomeHeading?.focus();
    } catch (error) {
      if (mine === seq) reveal = { status: "error", message: error instanceof Error ? error.message : String(error) };
    }
  }

  function hide() {
    reveal = null;
    closeCite();
  }

  const classKey = { miss: "classMiss", catch: "classCatch", false_alarm: "classFalse" } as const satisfies Record<string, Key>;
  const classText = { miss: "classMissText", catch: "classCatchText", false_alarm: "classFalseText" } as const satisfies Record<string, Key>;
  const revealState = $derived(
    reveal?.status === "ready"
      ? tr("replayStatusRevealed", { date: formatDay(reveal.view.window_end, ui.lang) })
      : reveal?.status === "loading"
        ? tr("replayStatusLoading")
        : reveal?.status === "error"
          ? tr("replayStatusError")
          : tr("replayStatusHidden"),
  );
</script>

{#snippet cite(c: ReplayCitation, asOf: string | null)}
  <button
    type="button"
    class="cite"
    data-testid="replay-citation"
    aria-expanded={ui.drawer?.n === c.n}
    aria-label={tr("replayCiteLabel", { n: c.n })}
    onclick={(e) => openCite(c, e.currentTarget, asOf)}>[{c.n}]</button>
{/snippet}

{#if loaded.status === "loading"}
  <div class="state" role="status"><h2>{tr("loading")}</h2></div>
{:else if loaded.status === "missing"}
  <div class="state"><h1>{tr("unknownDrug")}</h1><a class="btn btn-2" href={replayHash()}>{tr("replayCrumb")}</a></div>
{:else if loaded.status === "error"}
  <div class="state" role="alert"><h2>{tr("packError")}</h2><p><code>{loaded.message}</code></p></div>
{:else}
  {@const view = loaded.view}
  {@const asOf = view.summary.as_of}
  {@const date = formatDay(asOf, ui.lang)}
  {@const products = view.citations[0]}
  {@const patent = view.citations[1]}
  <div data-testid="replay-case" class="rp-case">
    <header class="rp-header">
      <PageHeader title={view.display_name} titleLang="en">
        {#snippet pretitle()}
          <nav class="crumb" aria-label={tr("crumbLabel")}><a href="#/">{tr("navDossiers")}</a><span aria-hidden="true">/</span><a href={replayHash()}>{tr("replayCrumb")}</a><span aria-hidden="true">/</span><span lang="en">{view.display_name}</span></nav>
        {/snippet}
        {#snippet meta()}<p class="rp-banner" data-testid="replay-banner">{tr("replayBanner", { date })}</p>{/snippet}
      </PageHeader>
      <p class="rp-status">
        <span class="rp-status-date">{tr("replayMetaAsOf")} <b>{date}</b></span>
        <span class="rp-status-state" data-testid="replay-state">{revealState}</span>
      </p>
      <p class="meta rp-meta">
        <span>{tr("replayMetaWindow")} <b>{tr("replayMetaWindowValue", { m: view.summary.window_months })}</b></span>
        <span>{tr("replayMetaMarket")} <b>{tr("replayMetaMarketValue")}</b></span>
      </p>
      <p class="printonly" data-testid="replay-print-note">
        {reveal?.status === "ready" ? tr("printRevealed", { date }) : tr("printHidden", { date })}
      </p>
    </header>

    <section class="panel rp-decision" aria-labelledby="rd-h">
      <div class="panel-head">
        <h2 id="rd-h">{tr("replayDecideTitle")}</h2>
      </div>
      <div class="panel-body rp-decision-body">
        <fieldset class="decide rp-decide">
          <legend>{tr("replayDecideLegend", { date })}</legend>
          <label><input type="radio" name="decision" value="fto" data-testid="replay-decide-fto" bind:group={decision} disabled={reveal?.status === "ready"} />{tr("replayDecideFto")}</label>
          <label><input type="radio" name="decision" value="later" data-testid="replay-decide-later" bind:group={decision} disabled={reveal?.status === "ready"} />{tr("replayDecideLater")}</label>
        </fieldset>
        <div class="rp-action">
          {#if reveal?.status === "ready"}
            <p class="rp-action-ready">{tr("replayAfterReveal")}</p>
          {:else}
            <button
              type="button"
              class="btn rp-reveal-btn"
              data-testid="replay-reveal"
              disabled={!decision || reveal?.status === "loading"}
              aria-describedby="reveal-hint"
              onclick={doReveal}>{reveal?.status === "loading" ? tr("replayRevealing") : tr("replayReveal")}</button>
            <p class="rp-hint" id="reveal-hint">{decision ? tr("replayRevealReady") : tr("replayRevealWait")}</p>
          {/if}
          {#if reveal?.status === "error"}
            <p class="field-msg rp-error" role="alert">{tr("replayRevealFailed")} <code>{reveal.message}</code></p>
          {/if}
          <p class="rp-note">{tr("replayDecideHint")}</p>
          <p class="sr-only" role="status">{reveal?.status === "ready" ? tr("replayOutcomeLoaded") : ""}</p>
        </div>
      </div>
    </section>

    <div class="rp-chronology">
      <section class="panel rp-record" aria-labelledby="rp-h">
        <div class="panel-head">
          <h2 id="rp-h">{tr("replayPublicTitle", { date })}</h2>
          <span class="panel-meta">{tr("replayPublicMeta", { date: formatDay(products.source.published_on, ui.lang) })}</span>
        </div>
        <div class="panel-body">
          <dl class="facts">
            <div class="row">
              <dt>{tr("replayProducts")}</dt>
              <dd class="plain">
                <ul class="plainlist" lang="en">{#each view.listed_products as p (p)}<li>{p}</li>{/each}</ul>
              </dd>
              <dd class="who"><span class="rp-role">{tr("roleObserved")}</span>{@render cite(products, asOf)}</dd>
            </div>
            <div class="row">
              <dt>{tr("replayPatent")}</dt>
              <dd class="plain" lang="en">US {view.listed_us_patent}</dd>
              <dd class="who"><span class="rp-role">{tr("roleObserved")}</span>{@render cite(patent, asOf)}</dd>
            </div>
          </dl>
          <p class="rp-note mt">{tr("replayPublicNote")}</p>
        </div>
      </section>

      {#if reveal?.status === "ready"}
        {@const r = reveal.view}
        {@const queued = r.development_rank <= r.development_queue_size}
        <section class="panel outcome rp-outcome" data-testid="replay-outcome" aria-labelledby="ro-h">
          <div class="panel-head">
            <h2 id="ro-h" tabindex="-1" bind:this={outcomeHeading}>{tr("replayOutcomeTitle")}</h2>
            <span class="panel-meta">{tr("replayOutcomeMeta", { from: date, to: formatDay(r.window_end, ui.lang) })}</span>
          </div>
          <div class="panel-body">
            <p class="verdict rp-verdict"><span class="rp-verdict-class" data-testid="replay-class">{tr(classKey[r.classification])}</span> <span class="rp-verdict-text">{tr(classText[r.classification])}</span></p>
            <dl class="facts mt">
              <div class="row">
                <dt>{tr("replayRankLabel")}<small>{queued ? tr("replayInQueue") : tr("replayOutQueue")}</small></dt>
                <dd class="plain">{tr("replayRankValue", { r: r.development_rank, n: r.development_queue_size })}</dd>
                <dd class="who"></dd>
              </div>
              <div class="row">
                <dt>{tr("replayApprovalLabel")}</dt>
                <dd class="plain">
                  {#if r.first_final_anda_date}{formatDay(r.first_final_anda_date, ui.lang)}{:else}{tr("replayNoApproval", { from: date, to: formatDay(r.window_end, ui.lang) })}{/if}
                </dd>
                <dd class="who"></dd>
              </div>
              <div class="row">
                <dt>{tr("replayYouChose")}</dt>
                <dd class="plain">{decision === "fto" ? tr("replayDecideFto") : tr("replayDecideLater")}</dd>
                <dd class="who"></dd>
              </div>
            </dl>
            <p class="rp-note mt">{tr("replayCaveat")}</p>
            <h3 class="mt">{tr("replayLaterSources")}</h3>
            <p class="mt rp-later-cites">{#each r.citations as c (c.n)}{@render cite(c, null)}{/each}</p>
            <button type="button" class="btn btn-2 rp-hide mt noprint" onclick={hide}>{tr("replayHide")}</button>
          </div>
        </section>
      {/if}
    </div>
  </div>
{/if}

<style>
  .rp-case {
    max-width: 1040px;
    margin: 0 auto;
    padding: var(--s4) var(--s4) var(--s7);
  }

  .rp-header {
    margin-bottom: var(--s5);
  }

  .rp-banner {
    margin: 0;
    font-size: var(--t-md);
    line-height: 1.5;
    color: var(--ink-2);
  }

  .rp-status {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--s2) var(--s4);
    margin: var(--s2) 0;
    font-size: var(--t-md);
    line-height: 1.5;
    color: var(--ink);
  }

  .rp-status-date {
    font-weight: 600;
  }

  .rp-status-state {
    color: var(--ink-2);
  }

  .rp-meta {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2) var(--s4);
    margin: var(--s2) 0 0;
    font-size: var(--t-md);
    line-height: 1.5;
    color: var(--muted);
  }

  .rp-meta b {
    font-weight: 600;
    color: var(--ink-2);
  }

  .rp-decision {
    margin-bottom: var(--s5);
    border-radius: var(--r-panel);
  }

  .rp-decision-body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(260px, 0.8fr);
    gap: var(--s4) var(--s6);
    align-items: start;
  }

  .rp-decide {
    display: grid;
    gap: var(--s2);
    margin: 0;
    padding: 0;
    border: 0;
    font-size: var(--t-md);
  }

  .rp-decide legend {
    margin-bottom: var(--s2);
    padding: 0;
    font-size: var(--t-md);
    font-weight: 600;
    line-height: 1.45;
    color: var(--ink);
  }

  .rp-decide label {
    display: flex;
    align-items: flex-start;
    gap: var(--s2);
    font-size: var(--t-md);
    line-height: 1.45;
    color: var(--ink);
    cursor: pointer;
  }

  .rp-decide input {
    flex: none;
    width: 1.125rem;
    height: 1.125rem;
    margin: 0.15rem 0 0;
    accent-color: var(--accent-fill);
  }

  .rp-action {
    display: grid;
    gap: var(--s2);
    align-content: start;
  }

  .rp-action .btn {
    justify-self: start;
    min-height: 44px;
    font-size: var(--t-md);
  }

  .rp-reveal-btn {
    font-weight: 700;
  }

  .rp-hint,
  .rp-note,
  .rp-action-ready,
  .rp-error {
    margin: 0;
    font-size: var(--t-md);
    line-height: 1.5;
    color: var(--ink-2);
  }

  .rp-action-ready {
    font-weight: 600;
    color: var(--ink);
  }

  .rp-error {
    color: var(--red);
  }

  .rp-note.mt {
    margin-top: var(--s4);
  }

  .rp-chronology {
    display: grid;
    gap: var(--s5);
  }

  .rp-chronology > .panel {
    border-radius: var(--r-panel);
  }

  .rp-role {
    display: inline-block;
    margin-right: var(--s2);
    font-size: var(--t-md);
    font-weight: 600;
    line-height: 1.45;
    color: var(--muted);
  }

  .rp-verdict {
    margin: 0;
    font-size: var(--t-lg);
    line-height: 1.45;
    color: var(--ink);
  }

  .rp-verdict-class {
    margin-right: 0.25em;
    font-weight: 700;
  }

  .rp-later-cites {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s1);
  }

  .rp-hide {
    min-height: 44px;
    font-size: var(--t-md);
  }

  .rp-action .btn:focus-visible,
  .rp-hide:focus-visible {
    outline: 2px solid var(--link);
    outline-offset: 2px;
  }

  @media (max-width: 720px) {
    .rp-case {
      padding: var(--s3) var(--s3) var(--s7);
    }

    .rp-decision-body {
      grid-template-columns: 1fr;
      gap: var(--s4);
    }

    .rp-action .btn {
      justify-self: stretch;
      width: 100%;
    }
  }
</style>
