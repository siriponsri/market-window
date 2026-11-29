<script lang="ts">
  import { tr } from "../lib/state.svelte.ts";

  let { name, back, backLabel }: { name: string; back: string; backLabel: string } = $props();
</script>

<div class="state">
  <h1>{tr("notBuiltTitle", { name })}</h1>
  <p>{tr("notBuiltBody")}</p>
  <a class="btn btn-2" href={back}>{backLabel}</a>
</div>
