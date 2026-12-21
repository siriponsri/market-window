<script lang="ts">
  import type { EpoTextData } from "../../lib/live/epo.ts";
  import type { Envelope } from "../../lib/live/types.ts";
  import { formatFetchTime } from "../../lib/liveDossier.ts";
  import { rankPassages } from "../../lib/passages/rank.ts";
  import {
    loadEpoPassages,
    passagesFromPasted,
    sourceFromPaste,
    type PassageSourceInfo,
  } from "../../lib/passages/source.ts";
  import type { PatentPassage } from "../../lib/passages/segment.ts";
  import { ui } from "../../lib/state.svelte.ts";
  import { t3c } from "../../lib/strings/live3c.ts";
  import EnvelopeNotices from "../live/EnvelopeNotices.svelte";
  import LiveError from "../live/LiveError.svelte";
  import PassageTable from "./PassageTable.svelte";

  const TOP_K = 10;

  let claimText = $state("");
  let pub = $state("");
  let pastedText = $state("");
  let passages = $state<PatentPassage[]>([]);
  let sourceInfo = $state<PassageSourceInfo | null>(null);
  let errorEnv = $state<Envelope<EpoTextData> | null>(null);
  let loading = $state(false);
  let seq = 0;

  const hasClaim = $derived(claimText.trim().length > 0);
  const ranked = $derived(
    hasClaim && passages.length > 0 ? rankPassages(claimText, passages, TOP_K) : [],
  );
  const hasError = $derived(Boolean(errorEnv?.error));
  const partialError = $derived(hasError && passages.length > 0 ? errorEnv : null);
  const fullError = $derived(hasError && passages.length === 0 ? errorEnv : null);

  async function fetchPatent() {
    const id = pub.trim();
    if (!id || loading) return;
    const mine = ++seq;
    loading = true;
    const result = await loadEpoPassages(id);
    if (mine !== seq) return;
    loading = false;
    errorEnv = result.error;
    passages = result.passages;
    sourceInfo = result.source;
  }

  function usePasted() {
    const raw = pastedText;
    if (!raw.trim()) return;
    seq += 1;
    loading = false;
    errorEnv = null;
    const next = passagesFromPasted(raw);
    passages = next;
    sourceInfo = sourceFromPaste(next);
  }
</script>

<section class="psg-page" data-testid="passage-locator" aria-labelledby="psg-title">
  <header class="psg-head">
    <p class="psg-eyebrow">{t3c("psgEyebrow")}</p>
    <h1 id="psg-title">{t3c("psgTitle")}</h1>
    <p class="psg-lede">{t3c("psgLede")}</p>
  </header>

  <div class="psg-grid">
    <section class="panel psg-panel" aria-labelledby="psg-input-h">
      <div class="panel-head">
        <h2 id="psg-input-h">{t3c("psgInputHeading")}</h2>
      </div>
      <div class="panel-body">
        <div class="psg-field">
          <label class="psg-label" for="psg-claim">{t3c("psgClaimLabel")}</label>
          <textarea
            id="psg-claim"
            class="psg-textarea"
            rows="5"
            spellcheck="false"
            placeholder={t3c("psgClaimPlaceholder")}
            aria-describedby="psg-claim-hint"
            bind:value={claimText}
          ></textarea>
          <p class="small psg-hint" id="psg-claim-hint">{t3c("psgClaimHint")}</p>
        </div>

        <fieldset class="psg-source">
          <legend>{t3c("psgSourceLegend")}</legend>
          <div class="psg-field">
            <label class="psg-label" for="psg-pub">{t3c("psgPubLabel")}</label>
            <div class="psg-row">
              <input
                id="psg-pub"
                class="psg-input"
                type="text"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                placeholder={t3c("psgPubPlaceholder")}
                bind:value={pub}
              />
              <button
                type="button"
                class="btn"
                onclick={fetchPatent}
                disabled={loading || !pub.trim()}
              >
                {loading ? t3c("psgFetching") : t3c("psgFetch")}
              </button>
            </div>
          </div>

          <p class="psg-or">{t3c("psgOr")}</p>

          <div class="psg-field">
            <label class="psg-label" for="psg-paste">{t3c("psgPasteLabel")}</label>
            <textarea
              id="psg-paste"
              class="psg-textarea"
              rows="7"
              spellcheck="false"
              placeholder={t3c("psgPastePlaceholder")}
              aria-describedby="psg-paste-hint"
              bind:value={pastedText}
            ></textarea>
            <p class="small psg-hint" id="psg-paste-hint">{t3c("psgPasteHint")}</p>
            <div class="psg-actions">
              <button type="button" class="btn btn-2" onclick={usePasted} disabled={!pastedText.trim()}>
                {t3c("psgUsePaste")}
              </button>
            </div>
          </div>
        </fieldset>

        {#if fullError}
          <p class="small psg-fallback">{t3c("psgErrorPasteHint")}</p>
        {/if}
      </div>
    </section>

    <section class="panel psg-panel psg-results" aria-labelledby="psg-results-h">
      <div class="panel-head">
        <h2 id="psg-results-h">{t3c("psgResultsHeading")}</h2>
        {#if ranked.length > 0}
          <span class="panel-meta">{t3c("psgPassageCount", { n: passages.length })}</span>
        {/if}
      </div>
      <div class="panel-body">
        {#if sourceInfo}
          <p class="live-source psg-source-line">
            {#if sourceInfo.kind === "epo"}
              <span class="live-source-name">{t3c("psgDocumentLabel")}</span>
              <span lang="en">{sourceInfo.used ?? ""}</span>
              {#if sourceInfo.requested && sourceInfo.requested !== sourceInfo.used}
                <span lang="en">{t3c("psgRequested", { id: sourceInfo.requested })}</span>
              {/if}
              {#if sourceInfo.source}
                <span lang="en">{sourceInfo.source}</span>
              {/if}
              {#if sourceInfo.fetchedAt}
                <span>{t3c("psgFetchedAt", { time: formatFetchTime(sourceInfo.fetchedAt, ui.lang) })}</span>
              {/if}
            {:else}
              <span class="live-source-name">{t3c("psgPastedSource")}</span>
              <span>{t3c("psgPassageCount", { n: sourceInfo.passageCount })}</span>
            {/if}
          </p>
        {/if}

        {#if partialError}
          <EnvelopeNotices env={partialError} onRetry={fetchPatent} />
        {/if}
        {#if fullError}
          <LiveError env={fullError} onRetry={fetchPatent} />
        {/if}

        {#if loading}
          <p class="live-empty" role="status">{t3c("psgFetchingStatus")}</p>
        {:else if ranked.length > 0}
          <p class="small psg-count" role="status">{t3c("psgTopCount", { n: ranked.length })}</p>
          <PassageTable rows={ranked} />
        {:else if !hasClaim}
          <p class="live-empty" role="status">{t3c("psgNeedClaim")}</p>
        {:else if passages.length === 0 && !fullError}
          <p class="live-empty" role="status">{t3c("psgNeedSource")}</p>
        {:else if passages.length > 0}
          <p class="live-empty" role="status">{t3c("psgNoResults")}</p>
        {/if}

        <p class="psg-notice">{t3c("psgNotice")}</p>
      </div>
    </section>
  </div>
</section>

<style>
  .psg-page {
    display: grid;
    gap: var(--s5);
    min-width: 0;
  }
  .psg-head {
    display: grid;
    gap: var(--s2);
    max-width: 78ch;
    min-width: 0;
  }
  .psg-eyebrow {
    margin: 0;
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--muted);
  }
  .psg-head h1 {
    margin: 0;
  }
  .psg-lede {
    margin: 0;
    color: var(--ink-2);
  }
  .psg-grid {
    display: grid;
    grid-template-columns: minmax(0, 360px) minmax(0, 1fr);
    gap: var(--s5);
    align-items: start;
    min-width: 0;
  }
  @media (max-width: 980px) {
    .psg-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .psg-panel {
    min-width: 0;
  }
  .psg-panel .panel-body {
    display: grid;
    gap: var(--s3);
    min-width: 0;
  }
  .psg-field {
    display: grid;
    gap: 6px;
    min-width: 0;
  }
  .psg-label {
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--head);
  }
  .psg-textarea,
  .psg-input {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    padding: 8px 10px;
    border: 1px solid var(--ctl);
    border-radius: var(--r-control);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--t-sm);
    line-height: 1.5;
  }
  .psg-textarea {
    resize: vertical;
  }
  .psg-hint {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .psg-source {
    display: grid;
    gap: var(--s3);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .psg-source legend {
    padding: 0;
    margin-bottom: var(--s1);
    font-size: var(--t-md);
    font-weight: 700;
    color: var(--head);
  }
  .psg-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s2);
    min-width: 0;
  }
  .psg-row .psg-input {
    flex: 1 1 11rem;
    width: auto;
  }
  .psg-row .btn {
    flex: 0 0 auto;
    white-space: nowrap;
  }
  .psg-or {
    margin: 0;
    font-size: var(--t-sm);
    color: var(--muted);
  }
  .psg-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2);
  }
  .psg-fallback {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .psg-source-line {
    margin-bottom: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .psg-count {
    margin: 0;
  }
  .psg-notice {
    margin-top: var(--s4);
    padding-top: var(--s3);
    border-top: 1px solid var(--line);
    max-width: 78ch;
    font-size: var(--t-sm);
    color: var(--ink-2);
  }
</style>
