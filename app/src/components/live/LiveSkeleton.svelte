<script lang="ts">
  import { tr } from "../../lib/state.svelte.ts";

  let { rows = 4 }: { rows?: number } = $props();
</script>

<div class="live-skel" role="status" aria-live="polite">
  <span class="sr-only">{tr("liveFetching")}</span>
  {#each Array.from({ length: rows }) as _, index (index)}
    <span class="live-skel-line" aria-hidden="true" class:short={index % 3 === 2}></span>
  {/each}
</div>
