<script lang="ts">
  import { resolveIngredientChoices } from "../../lib/liveDossier.ts";
  import type { RxNavIngredient } from "../../lib/live/index.ts";
  import { liveHash, tr } from "../../lib/state.svelte.ts";

  let { variant = "start" }: { variant?: "topbar" | "start" } = $props();

  let q = $state("");
  let busy = $state(false);
  let message = $state("");
  let noMatch = $state(false);
  let lastQuery = $state("");
  let choices = $state<RxNavIngredient[]>([]);
  let pickOpen = $state(false);
  let seq = 0;

  const topbar = $derived(variant === "topbar");
  const inputId = $derived(topbar ? "live-drug-top" : "live-drug-q");
  const hintId = $derived(`${inputId}-hint`);
  const listTitleId = $derived(`${inputId}-pick-title`);

  function reset() {
    seq += 1;
    busy = false;
    message = "";
    noMatch = false;
    choices = [];
    pickOpen = false;
  }

  function choose(choice: RxNavIngredient, typed: string) {
    pickOpen = false;
    choices = [];
    if (topbar) q = "";
    location.hash = liveHash(choice.name, typed);
  }

  async function submit() {
    if (busy) return;
    const typed = q.trim();
    if (!typed) return;
    const mine = ++seq;
    busy = true;
    message = "";
    noMatch = false;
    choices = [];
    pickOpen = false;
    lastQuery = typed;
    try {
      const result = await resolveIngredientChoices(typed);
      if (mine !== seq) return;
      busy = false;
      if (result.ingredients.length === 1) {
        choose(result.ingredients[0], typed);
        return;
      }
      if (result.ingredients.length > 1) {
        choices = result.ingredients.slice(0, 5);
        pickOpen = true;
        return;
      }
      if (result.envelope.retryAfterSeconds !== undefined) {
        message = tr("liveRateLimited", { n: result.envelope.retryAfterSeconds });
      } else if (result.envelope.error) {
        message = `${tr("liveSearchError")} ${result.envelope.error}`;
      } else {
        noMatch = true;
      }
    } catch (error) {
      if (mine !== seq) return;
      busy = false;
      message = `${tr("liveSearchError")} ${error instanceof Error ? error.message : String(error)}`;
    }
  }
</script>

<form
  class="live-search"
  class:live-search-topbar={topbar}
  role="search"
  onsubmit={(event) => {
    event.preventDefault();
    void submit();
  }}
>
  {#if !topbar}
    <label for={inputId}>{tr("liveSearchLabel")}</label>
  {/if}
  <div class="live-search-row">
    {#if topbar}
      <label class="sr-only" for={inputId}>{tr("liveSearchLabel")}</label>
    {/if}
    <input
      id={inputId}
      type="search"
      autocomplete="off"
      spellcheck="false"
      placeholder={tr("liveSearchLabel")}
      aria-label={topbar ? tr("liveSearchLabel") : undefined}
      aria-describedby={topbar ? undefined : hintId}
      aria-controls={pickOpen ? `${inputId}-pick` : undefined}
      bind:value={q}
      oninput={() => {
        if (pickOpen) {
          pickOpen = false;
          choices = [];
        }
        noMatch = false;
        message = "";
      }}
      onkeydown={(event) => {
        if (event.key === "Escape" && pickOpen) {
          pickOpen = false;
          choices = [];
        }
      }}
    />
    <button type="submit" class="btn" disabled={busy || !q.trim()}>
      {topbar ? tr("liveSearchGo") : tr("liveSearchButton")}
    </button>
  </div>
  {#if !topbar}
    <p class="small" id={hintId}>{tr("liveSearchHint")}</p>
  {/if}
  {#if busy}
    <p class="live-search-status" role="status">{tr("liveSearching")}</p>
  {/if}
  {#if message}
    <p class="field-msg" role="alert">
      <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
      <span>{message}</span>
    </p>
  {:else if noMatch}
    <p class="field-msg live-search-nomatch" role="status">{tr("liveSearchNoMatch", { q: lastQuery })}</p>
  {/if}
  {#if pickOpen && choices.length > 0}
    <div class="live-pick" id={`${inputId}-pick`} role="group" aria-labelledby={listTitleId}>
      <p class="live-pick-title" id={listTitleId}>{tr("liveSearchPickTitle")}</p>
      <ul class="live-pick-list match-list">
        {#each choices as choice (choice.rxcui)}
          <li>
            <button type="button" onclick={() => choose(choice, lastQuery)}>
              <span lang="en">{choice.name}</span>
              <span class="live-pick-id">RxCUI {choice.rxcui}</span>
            </button>
          </li>
        {/each}
      </ul>
    </div>
  {/if}
</form>
