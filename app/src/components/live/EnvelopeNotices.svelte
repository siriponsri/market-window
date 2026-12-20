<script lang="ts">
  import type { Envelope } from "../../lib/live/index.ts";
  import { tr } from "../../lib/state.svelte.ts";

  let {
    env,
    shown,
    total,
    onRetry,
  }: { env: Envelope<unknown>; shown?: number; total?: number; onRetry?: () => void } = $props();
</script>

{#if shown !== undefined && total !== undefined && total > shown}
  <p class="live-notice" role="status">
    <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
    <span>{tr("liveTruncated", { shown, total })}</span>
  </p>
{/if}
{#if env.error && env.data}
  <div class="live-notice live-notice-warn" role="status">
    <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
    <span class="live-notice-text">{env.error}</span>
    {#if onRetry}
      <button type="button" class="btn btn-2 btn-sm" onclick={onRetry}>{tr("retry")}</button>
    {/if}
  </div>
{/if}
