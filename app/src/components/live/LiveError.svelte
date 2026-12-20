<script lang="ts">
  import type { Envelope } from "../../lib/live/index.ts";
  import { tr } from "../../lib/state.svelte.ts";

  let { env, onRetry }: { env: Envelope<unknown>; onRetry: () => void } = $props();

  const detail = $derived(
    env.retryAfterSeconds !== undefined
      ? tr("liveRateLimited", { n: env.retryAfterSeconds })
      : (env.error ?? tr("liveLoadError")),
  );
</script>

<div class="live-error" role="alert">
  <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
  <div class="live-error-text">
    <p><b>{tr("liveLoadError")}</b></p>
    <p class="live-error-detail">{detail}</p>
  </div>
  <button type="button" class="btn btn-2 btn-sm" onclick={onRetry}>{tr("retry")}</button>
</div>
