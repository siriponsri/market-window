<script lang="ts">
  // Names the publisher and keeps the exact identifier below it, because an auditor needs both.
  import { sourceName } from "../../lib/sourceNames.ts";
  let { source }: { source: { sourceId: string; edition: string; issuer?: string | null } } = $props();
  const name = $derived(sourceName(source));
</script>

<span lang="en">{name} ({source.edition})</span>{#if name !== source.sourceId}<span class="id" lang="en">{source.sourceId}</span>{/if}

<style>
  .id { display: block; font-size: var(--fs-xs, 0.8125rem); color: var(--muted, inherit); overflow-wrap: anywhere; }
</style>
