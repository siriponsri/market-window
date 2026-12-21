<script lang="ts">
  import type { AssistantFact } from "../../lib/assistant/context.ts";
  import { parseCitations } from "../../lib/assistant/citations.ts";
  import { t5 } from "../../lib/strings/live5.ts";

  let { answer, facts, model }: { answer: string; facts: AssistantFact[]; model: string } = $props();

  const byId = $derived(new Map(facts.map((fact) => [fact.id, fact])));
  const tokens = $derived(parseCitations(answer));
</script>

<section class="ast-answer" aria-labelledby="ast-answer-h" data-testid="assistant-answer">
  <div class="ast-answer-head">
    <h3 id="ast-answer-h">{t5("astAnswerHeading")}</h3>
    {#if model}
      <span class="ast-answer-model" lang="en">{t5("astAnswerModel", { model })}</span>
    {/if}
  </div>
  <p class="ast-answer-text">
    {#each tokens as token, index (index)}
      {#if token.type === "text"}
        {token.text}
      {:else if byId.has(token.id)}
        {@const fact = byId.get(token.id)!}
        <a
          class="ast-cite"
          href={fact.url}
          target="_blank"
          rel="noopener noreferrer"
          title={t5("astFactSource", { source: fact.source })}
        >{token.raw}</a>
      {:else}
        <span class="ast-cite-unknown" title={t5("astAnswerNote")}>{token.raw}</span>
      {/if}
    {/each}
  </p>
  <p class="ast-answer-note">{t5("astAnswerNote")}</p>
</section>

<style>
  .ast-answer {
    margin-top: var(--s4);
    padding: var(--s3) var(--s4);
    border: 1px solid var(--line);
    border-radius: var(--r-control);
    background: var(--surface-2);
  }
  .ast-answer-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 2px var(--s3);
    margin-bottom: var(--s2);
  }
  .ast-answer-head h3 {
    font-size: var(--t-md);
    font-weight: 700;
    color: var(--head);
  }
  .ast-answer-model {
    font-size: var(--t-sm);
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .ast-answer-text {
    font-size: var(--t-md);
    color: var(--ink);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    max-width: 72ch;
  }
  .ast-cite {
    font-weight: 700;
    white-space: nowrap;
  }
  .ast-cite-unknown {
    color: var(--muted);
    white-space: nowrap;
  }
  .ast-answer-note {
    margin-top: var(--s2);
    font-size: var(--t-sm);
    color: var(--muted);
    max-width: 72ch;
  }
</style>
