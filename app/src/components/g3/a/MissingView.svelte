<script lang="ts">
  import { tr, returnToOverview } from "../../../lib/state.svelte.ts";

  let { name, slug, back, backLabel, drugId }: { name: string; slug: string; back: string; backLabel: string; drugId?: string } = $props();
</script>

<div class="state missing" data-testid="g3-missing-view" data-slug={slug}>
  <h1>{tr("g3MissingTitle", { name })}</h1>
  <p>{tr("g3MissingBody")}</p>
  <p class="small">{tr("g3MissingSlug")} <code>{slug}</code></p>
  <a class="btn btn-2" href={back} onclick={(event) => { if (drugId) returnToOverview(event, drugId); }}>{backLabel}</a>
</div>

<style>
  .missing p.small { margin-top: var(--s2); }
  code { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: var(--t-xs); }
</style>
