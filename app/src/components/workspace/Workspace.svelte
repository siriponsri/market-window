<script lang="ts">
  import type { Backend } from "../../lib/backend.ts";
  import type { PackSummary } from "../../lib/view.ts";
  let { backend, summary }: { backend: Backend; summary: PackSummary } = $props();
</script>
