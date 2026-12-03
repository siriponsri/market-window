<script lang="ts">
  import { tr } from "../../lib/state.svelte.ts";
  import type { Label } from "../../lib/research/index.ts";
  import { labelKey } from "./labels.ts";

  // One evidence label per field, from the closed contract. Every tag carries an icon and a word.
  const ICONS: Record<Label, { icon: string; tone: "observed" | "model" | "gap" }> = {
    observed: { icon: "i-check", tone: "observed" },
    forecast: { icon: "i-model", tone: "model" },
    scenario: { icon: "i-flask", tone: "model" },
    "human-pending": { icon: "i-warn", tone: "gap" },
    UNVERIFIED: { icon: "i-warn", tone: "gap" },
  };

  let { label }: { label: Label } = $props();
  // A label outside the contract is shown as unverified, never as a class it does not name.
  const tag = $derived(ICONS[label] ?? ICONS.UNVERIFIED);
</script>

<span class="tag tag-{tag.tone}" data-testid="rp-label"><svg class="icon" aria-hidden="true"><use href="#{tag.icon}"/></svg>{tr(labelKey(label))}</span>
