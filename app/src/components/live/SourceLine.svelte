<script lang="ts">
  import type { Envelope } from "../../lib/live/index.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";
  import { formatFetchTime } from "../../lib/liveDossier.ts";

  let { env }: { env: Envelope<unknown> | null } = $props();
</script>

{#if env}
  <p class="live-source">
    <span class="live-source-name" lang="en">{env.source}</span>
    <a href={env.url} target="_blank" rel="noopener noreferrer" title={env.url}>{tr("liveQueryLink")}</a>
    <span>{tr("liveFetchedAt", { time: formatFetchTime(env.fetchedAt, ui.lang) })}</span>
  </p>
{/if}
