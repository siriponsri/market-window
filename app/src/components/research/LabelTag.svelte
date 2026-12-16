<script lang="ts">
  import { tr } from "../../lib/state.svelte.ts";
  import type { Label } from "../../lib/research/index.ts";
  import { labelKey } from "./labels.ts";

  // One evidence label per field, from the closed contract. Labels stay plain text with an icon.
  // The warning symbol is reserved for labels and states that need action or caution.
  const ICONS: Record<Label, { icon: string; tone: "observed" | "model" | "gap" }> = {
    observed: { icon: "i-check", tone: "observed" },
    forecast: { icon: "i-model", tone: "model" },
    scenario: { icon: "i-flask", tone: "model" },
    "human-pending": { icon: "i-warn", tone: "gap" },
    UNVERIFIED: { icon: "i-warn", tone: "gap" },
  };

  // A suppressed England forecast keeps the contract label for the data, but the tag reads as
  // withheld so the screen never presents an unqualified number as a forecast.
  let { label, withheld = false }: { label: Label; withheld?: boolean } = $props();
  // A label outside the contract is shown as unverified, never as a class it does not name.
  const tag = $derived(ICONS[label] ?? ICONS.UNVERIFIED);
</script>

{#if withheld}
  <span class="rp-label-tag" data-tone="gap" data-testid="rp-label"><svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>{tr("rpWithheld")}</span>
{:else}
  <span class="rp-label-tag" data-tone={tag.tone} data-testid="rp-label"><svg class="icon" aria-hidden="true"><use href="#{tag.icon}"/></svg>{tr(labelKey(label))}</span>
{/if}

<style>
  .rp-label-tag {
    display: inline-flex;
    align-items: center;
    gap: var(--s1);
    color: var(--ink-2);
    font-size: var(--t-md);
    font-weight: 600;
    line-height: 1.4;
    letter-spacing: 0;
    word-break: keep-all;
    overflow-wrap: normal;
  }
  .rp-label-tag .icon {
    flex: 0 0 auto;
    width: 16px;
    height: 16px;
    color: var(--muted);
  }
  .rp-label-tag[data-tone="gap"] {
    color: var(--amber);
  }
  .rp-label-tag[data-tone="gap"] .icon {
    color: var(--amber);
  }
</style>
