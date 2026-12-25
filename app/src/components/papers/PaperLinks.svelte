<script lang="ts">
  import { papersHash, ui, type PaperKind } from "../../lib/state.svelte.ts";
  import { papers } from "../../lib/strings/papers.ts";

  let { kinds, id = "" }: { kinds: PaperKind[]; id?: string } = $props();
  const t = $derived(papers[ui.lang]);
</script>

<p class="small mt" data-testid="paper-links">
  {t.links}{#each kinds as kind, i}{i ? ", " : " "}<a href={papersHash(kind, id)}>{t[kind]}</a>{/each}
</p>
