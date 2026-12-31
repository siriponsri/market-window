<script lang="ts">
  import type { LetterItem, PaperForm } from "../../lib/papers/model.ts";
  import type { PaperStrings } from "../../lib/strings/papers.ts";
  import { formatDay } from "../../lib/dates.ts";
  import { ui } from "../../lib/state.svelte.ts";

  let { items, form, t }: { items: LetterItem[]; form: PaperForm; t: PaperStrings } = $props();
  const selected = $derived(items.filter(item => form.enclosures.includes(item.id)));
</script>

<!-- A field the writer has not filled in shows its own name in brackets. -->
{#snippet fill(value: string, label: string)}{#if value}{value}{:else}<span class="blank">[{label}]</span>{/if}{/snippet}

{#snippet subject()}<p><b>{t.subject}</b> {@render fill(form.subject, t.subject)}</p>{/snippet}

{#snippet recipient()}
  <p><b>{t.addressee}</b> {@render fill(form.addressee, t.addresseeName)}<br />{t[form.route]}</p>
{/snippet}

{#snippet enclosures()}
  <div>
    <b>{t.enclosures}</b>
    {#if selected.length}
      <ol>
        {#each selected as item (item.id)}
          <li>{item.label}{#if item.source}<p class="note">{item.source}</p>{/if}</li>
        {/each}
      </ol>
    {:else}
      <span class="blank">[{items.length ? t.noneChosen : t.noEnclosures}]</span>
    {/if}
  </div>
{/snippet}

<div class="letter">
  <p>{@render fill(form.company, t.company)}</p>
  <p class="date">{@render fill(form.date && formatDay(form.date, ui.lang), t.date)}</p>
  {#if ui.lang === "th"}
    {@render subject()}
    {@render recipient()}
    {@render enclosures()}
  {:else}
    {@render recipient()}
    {@render subject()}
  {/if}
  <p class="pre">{@render fill(form.request, t.request)}</p>
  {#if ui.lang !== "th"}{@render enclosures()}{/if}
  <div class="signature">
    <p>{t.closing}</p>
    <p class="line">{t.signature}</p>
    <p>{@render fill(form.sender, t.sender)}<br />{@render fill(form.position, t.position)}</p>
  </div>
</div>

<style>
  .letter { display: grid; gap: var(--s4); }
  .letter p { margin: 0; }
  .letter ol { margin: var(--s1) 0 0; }
  .letter .date { text-align: right; }
  .blank { color: #59605c; }
  .signature { justify-self: end; width: min(100%, 280px); text-align: center; break-inside: avoid; margin-top: var(--s4); }
  .signature .line { border-bottom: 1px solid currentColor; margin: var(--s7) 0 var(--s2); text-align: left; }
</style>
