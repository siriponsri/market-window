<script lang="ts">
  import { tr, ui } from "../../lib/state.svelte.ts";
  import { formatDay } from "../../lib/dates.ts";
  import { formatValue, isWithheldForecast, type Item } from "./model.ts";
  import { causeText } from "./labels.ts";
  import LabelTag from "./LabelTag.svelte";
  import StatusTag from "./StatusTag.svelte";
  import CiteButton from "./CiteButton.svelte";

  // One evidence item. The limitation is always visible. A withheld item shows its reason and
  // never a value or a zero. The trace prints with the card because the drawer is not printed.
  let { item, number }: { item: Item; number: number | null } = $props();
  const value = $derived(item.field.value === null || item.field.value === undefined ? "" : formatValue(item.field.value, tr("rpYes"), tr("rpNo")));
</script>

<article class="rp-card" class:rp-is-withheld={item.withheld} data-testid="rp-item">
  <div class="rp-card-head">
    <span class="rp-id" lang="en">{item.field.id}</span>
    <LabelTag label={item.field.label} withheld={isWithheldForecast(item)} />
    {#if item.field.status}<StatusTag status={item.field.status} />{/if}
    {#if item.field.originalState}<span class="small" lang="en">{tr("rpOriginalState", { code: item.field.originalState })}</span>{/if}
  </div>
  {#if item.withheld}
    <p class="rp-withheld" data-testid="rp-withheld">
      <span class="tag tag-gap"><svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>{tr("rpWithheld")}</span>
      <span>{item.reason ?? causeText(item.cause)}</span>
    </p>
  {:else}
    <p class="rp-value">{tr("rpValue")}<b data-testid="rp-value">{value}</b>{#if item.field.unit}<span class="rp-unit" lang="en">{item.field.unit}</span>{/if}</p>
    {#if item.englandQualified}<p class="rp-qual">{tr("rpEnglandQualified")}</p>{/if}
  {/if}
  {#if item.scope?.limitation}
    <p class="rp-limit" data-testid="rp-limitation"><span class="rp-limit-label">{tr("rpLimitationLabel")}</span> {item.scope.limitation}</p>
  {/if}
  {#if item.field.owner}<p class="small">{tr("rpOwner", { owner: item.field.owner })}</p>{/if}
  <div class="rp-card-foot">
    <CiteButton fieldId={item.field.id} label={item.field.label} trace={item.trace} {number} />
    {#if item.trace?.snapshot}<span class="small">{tr("rpSnapshotOn", { date: formatDay(item.trace.snapshot, ui.lang) })}</span>{/if}
  </div>
  {#if item.trace?.source && item.trace.receipt}
    {@const source = item.trace.source}
    {@const receipt = item.trace.receipt}
    <div class="printonly rp-print">
      <p><span>{tr("rpSource")}, {tr("dLocator")}:</span> <span class="hash" lang="en">{source.locator}</span></p>
      <p><span>{tr("rpSource")}, {tr("dHash")}:</span> <span class="hash">{source.sha256}</span></p>
      <p><span>{tr("rpReceipt")}, {tr("dLocator")}:</span> <span class="hash" lang="en">{receipt.locator}</span></p>
      <p><span>{tr("rpReceipt")}, {tr("dHash")}:</span> <span class="hash">{receipt.sha256}</span></p>
    </div>
  {/if}
</article>
