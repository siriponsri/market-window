<script lang="ts">
  import { drugName, liveHash, returnToOverview, tr } from "../../../lib/state.svelte.ts";

  let { name, slug, back, drugId, liveName }: { name: string; slug: string; back: string; drugId: string; liveName?: string } = $props();
</script>

<div class="state" data-testid="g3-empty-view" data-slug={slug}>
  <h1>{tr("g3EmptyTitle", { name })}</h1>
  <p class="chips"><span class="chip" lang="en">{drugName(drugId)}</span></p>
  <p>{tr("g3EmptyBody")}</p>
  <p class="actions">
    {#if liveName}<a class="btn" href={liveHash(liveName)} data-testid="g3-empty-live">{tr("dossierLive")}</a>{/if}
    <a class="btn btn-2" href={back} onclick={(event) => returnToOverview(event, drugId)}>{tr("backToOverview")}</a>
  </p>
</div>

<style>
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s3);
    margin-top: var(--s4);
  }
</style>
