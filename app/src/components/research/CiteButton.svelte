<script lang="ts">
  import { openResearchTrace, tr, ui } from "../../lib/state.svelte.ts";
  import type { Field, Trace } from "../../lib/research/index.ts";

  // The inline evidence chip of the research pane. One action opens the source and receipt drawer.
  let { fieldId, label, trace, number }: {
    fieldId: string; label: Field["label"]; trace: Trace | null; number: number | null;
  } = $props();
</script>

{#if trace && number !== null}
  <button
    type="button"
    class="cite"
    aria-expanded={ui.researchDrawer?.fieldId === fieldId}
    aria-label={tr("rpCiteLabel", { n: number, item: fieldId })}
    onclick={(e) => openResearchTrace({ fieldId, label, trace }, e.currentTarget)}
  >[{number}]</button>
{:else}
  <span class="small">{tr("rpTraceMissing")}</span>
{/if}
