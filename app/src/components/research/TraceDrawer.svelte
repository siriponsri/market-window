<script lang="ts">
  import { closeResearchTrace, tr, ui } from "../../lib/state.svelte.ts";
  import { formatDay } from "../../lib/dates.ts";
  import type { EvidenceRef } from "../../lib/research/index.ts";
  import ExtLink from "../ExtLink.svelte";
  import LabelTag from "./LabelTag.svelte";

  // Research evidence drawer. Same surface, motion and keys as the evidence drawer (Drawer.svelte),
  // with the source and the receipt one below the other, each with its own locator and SHA-256.
  let closeButton: HTMLButtonElement | undefined = $state();
  const open = $derived(ui.researchDrawer !== null);

  $effect(() => {
    if (open) closeButton?.focus();
  });

  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape" && open) closeResearchTrace();
  }
  const yes = (flag: boolean) => (flag ? tr("rpYes") : tr("rpNo"));
</script>

{#snippet ref(title: string, ref: EvidenceRef)}
  <dl>
    <dt>{title} {tr("rpId")}</dt><dd lang="en">{ref.id}</dd>
    <dt>{title} {tr("dIssuer")}</dt><dd>{ref.issuer}</dd>
    <dt>{title} {tr("dEdition")}</dt><dd>{ref.edition}</dd>
    <dt>{title} {tr("rpSummary")}</dt><dd>{ref.summary}</dd>
    <dt>{title} {tr("dLocator")}</dt><dd class="hash" lang="en">{ref.locator}</dd>
    <dt>{title} {tr("dHash")}</dt><dd class="hash">{ref.sha256}</dd>
    <dt>{title} {tr("dRights")}</dt><dd><span lang="en">{ref.rights.license}</span>. {ref.rights.attribution}</dd>
    <dt>{title} {tr("rpTerms")}</dt>
    <dd>
      {#if ref.rights.termsUrl}<ExtLink href={ref.rights.termsUrl}>{ref.rights.termsUrl.replace(/^https:\/\//, "")}</ExtLink>{:else}{tr("noLink")}{/if}
    </dd>
    <dt>{title} {tr("rpTransformation")}</dt><dd>{ref.rights.transformation}</dd>
    <dt>{title} {tr("rpRedistribution")}</dt><dd>{yes(ref.rights.redistribution)}</dd>
    <dt>{title} {tr("rpCommercial")}</dt><dd>{yes(ref.rights.commercialUse)}</dd>
  </dl>
{/snippet}

<svelte:window onkeydown={onKey} />

<div class="drawer" class:open role="dialog" inert={!open} aria-hidden={!open} aria-labelledby="rd-h" data-testid="rp-drawer">
  <header>
    <h2 id="rd-h">{tr("rpDrawerTitle")}</h2>
    <button type="button" class="btn btn-2 btn-sm" bind:this={closeButton} onclick={closeResearchTrace} tabindex={open ? 0 : -1}>
      <svg class="icon" aria-hidden="true"><use href="#i-close"/></svg>{tr("close")}
    </button>
  </header>
  {#if ui.researchDrawer}
    {@const d = ui.researchDrawer}
    <div class="body">
      <p class="rp-drawer-item"><LabelTag label={d.label} /><span>{tr("rpDrawerFor", { item: d.fieldId })}</span></p>
      {#if d.trace?.source && d.trace.receipt}
        {@render ref(tr("rpSource"), d.trace.source)}
        {@render ref(tr("rpReceipt"), d.trace.receipt)}
        <dl>
          <dt>{tr("rpSnapshotDate")}</dt><dd>{d.trace.snapshot ? formatDay(d.trace.snapshot, ui.lang) : tr("metaNone")}</dd>
        </dl>
      {:else}
        <p>{tr("rpTraceMissingBody")}</p>
      {/if}
      {#if d.trace?.reason}<p>{d.trace.reason}</p>{/if}
      <p class="small mt">{tr("drawerNote")}</p>
    </div>
  {/if}
</div>
