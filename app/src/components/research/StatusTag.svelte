<script lang="ts">
  import { tr } from "../../lib/state.svelte.ts";
  import type { Status } from "../../lib/research/index.ts";
  import { statusKey } from "./labels.ts";

  // Status is independent of the evidence label. Blocked is a gap; the other two are neutral words.
  const ICONS: Record<Exclude<Status, null>, { icon: string; gap: boolean }> = {
    BLOCKED: { icon: "i-lock", gap: true },
    NOT_RUN: { icon: "i-close", gap: false },
    EXCLUDED: { icon: "i-close", gap: false },
  };

  let { status }: { status: Exclude<Status, null> } = $props();
  const tag = $derived(ICONS[status] ?? ICONS.NOT_RUN);
</script>

<span class="tag" class:tag-gap={tag.gap} data-testid="rp-status"><svg class="icon" aria-hidden="true"><use href="#{tag.icon}"/></svg>{tr(statusKey(status))}</span>
