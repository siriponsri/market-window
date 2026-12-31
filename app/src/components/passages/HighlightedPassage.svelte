<script lang="ts">
  import { highlightSegments } from "../../lib/passages/rank.ts";

  let { text, terms }: { text: string; terms: string[] } = $props();

  const segments = $derived(highlightSegments(text, terms));
</script>

<span class="psg-excerpt">{#each segments as segment, index (index)}{#if segment.match}<mark>{segment.text}</mark>{:else}{segment.text}{/if}{/each}</span>

<style>
  mark {
    background: var(--select);
    color: var(--ink);
    padding: 0 1px;
  }
</style>
