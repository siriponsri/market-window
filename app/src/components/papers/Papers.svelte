<script lang="ts">
  import type { Backend } from "../../lib/backend.ts";
  import type { PaperKind } from "../../lib/state.svelte.ts";
  import type { PackSummary } from "../../lib/view.ts";
  let { backend, summary, kind, id }: { backend: Backend; summary: PackSummary; kind: PaperKind | ""; id: string } = $props();
</script>
