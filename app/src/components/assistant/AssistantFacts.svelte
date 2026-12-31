<script lang="ts">
  import type { AssistantFact } from "../../lib/assistant/context.ts";
  import { formatFetchTime } from "../../lib/liveDossier.ts";
  import { ui } from "../../lib/state.svelte.ts";
  import { t5 } from "../../lib/strings/live5.ts";

  let {
    facts,
    truncated,
    maxChars,
    droppedCount,
  }: { facts: AssistantFact[]; truncated: boolean; maxChars: number; droppedCount: number } = $props();
</script>

<details class="ast-facts" data-testid="assistant-facts">
  <summary>{t5("astFactsSummary", { n: facts.length })}</summary>
  {#if truncated}
    <p class="ast-facts-note">{t5("astFactsTruncated", { n: maxChars, dropped: droppedCount })}</p>
  {/if}
  {#if facts.length === 0}
    <p class="ast-facts-note">{t5("astFactsEmpty")}</p>
  {:else}
    <ol class="ast-facts-list">
      {#each facts as fact (fact.id)}
        <li class="ast-fact" data-fact-id={fact.id}>
          <span class="ast-fact-id">[{fact.id}]</span>
          <div class="ast-fact-body">
            <p class="ast-fact-text">{fact.text}</p>
            <p class="ast-fact-meta">
              <span>{t5("astFactSource", { source: fact.source })}</span>
              {#if fact.fetchedAt}
                <span>{t5("astFactFetched", { time: formatFetchTime(fact.fetchedAt, ui.lang) })}</span>
              {/if}
              <a href={fact.url} target="_blank" rel="noopener noreferrer">{t5("astFactLink")}</a>
            </p>
          </div>
        </li>
      {/each}
    </ol>
  {/if}
</details>

<style>
  .ast-facts {
    margin-top: var(--s4);
    border-top: 1px solid var(--line);
    padding-top: var(--s3);
  }
  .ast-facts summary {
    cursor: pointer;
    font-weight: 700;
    font-size: var(--t-sm);
    color: var(--head);
    min-height: 32px;
    display: flex;
    align-items: center;
  }
  .ast-facts-note {
    margin-top: var(--s2);
    font-size: var(--t-sm);
    color: var(--muted);
    max-width: 72ch;
  }
  .ast-facts-list {
    margin-top: var(--s2);
    display: grid;
    gap: var(--s2);
    max-height: 24rem;
    overflow: auto;
  }
  .ast-fact {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--s2);
    padding-bottom: var(--s2);
    border-bottom: 1px solid var(--line);
  }
  .ast-fact:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }
  .ast-fact-id {
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--ink-2);
    white-space: nowrap;
  }
  .ast-fact-body {
    min-width: 0;
  }
  .ast-fact-text {
    font-size: var(--t-sm);
    color: var(--ink);
    overflow-wrap: anywhere;
    max-width: 72ch;
  }
  .ast-fact-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 2px var(--s3);
    margin-top: 2px;
    font-size: var(--t-sm);
    color: var(--muted);
  }
</style>
