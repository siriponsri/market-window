<script lang="ts">
  import { tr } from "../../lib/state.svelte.ts";
  import { formatValue, type Item } from "./model.ts";
  import { causeText, labelKey, statusKey } from "./labels.ts";
  import CiteButton from "./CiteButton.svelte";

  // Audit table in the style of the review table: every field with its label, value or null reason,
  // status, original state code, owner and trace. Seven columns. Nulls print as withheld with the reason.
  // Labels and statuses are single words here so the columns stay narrow.
  let { items, number }: { items: Item[]; number: (traceId: string) => number | null } = $props();
  const value = (item: Item) => item.field.value === null || item.field.value === undefined
    ? "" : formatValue(item.field.value, tr("rpYes"), tr("rpNo"));
</script>

<div class="tablewrap">
  <table class="rp-audit" data-testid="rp-audit">
    <caption class="sr-only">{tr("rpAuditTitle")}</caption>
    <thead>
      <tr>
        <th scope="col">{tr("rpItem")}</th>
        <th scope="col">{tr("rpColLabel")}</th>
        <th scope="col">{tr("rpColValue")}</th>
        <th scope="col">{tr("rpColStatus")}</th>
        <th scope="col">{tr("rpColState")}</th>
        <th scope="col">{tr("rpColOwner")}</th>
        <th scope="col">{tr("rpColTrace")}</th>
      </tr>
    </thead>
    <tbody>
      {#each items as item (item.field.id)}
        <tr data-testid="rp-audit-row">
          <td class="rp-nowrap"><span class="rp-id" lang="en">{item.field.id}</span><small>{item.kind === "case" ? tr("rpKindCase") : item.kind === "general" ? tr("rpKindGeneral") : tr("rpNoScope")}</small></td>
          <td class="rp-nowrap" data-testid="rp-label">{tr(labelKey(item.field.label))}</td>
          <td>
            {#if item.withheld}
              <span class="rp-withheld"><span class="rp-word-gap">{tr("rpWithheld")}</span><span>{item.reason ?? causeText(item.cause)}</span></span>
            {:else}
              <span data-testid="rp-value">{value(item)}</span>{#if item.field.unit} <span lang="en">{item.field.unit}</span>{/if}
            {/if}
          </td>
          <td class="rp-nowrap">{#if item.field.status}{tr(statusKey(item.field.status))}{:else}{tr("metaNone")}{/if}</td>
          <td class="rp-nowrap" lang="en">{item.field.originalState ?? tr("metaNone")}</td>
          <td>{item.field.owner ?? tr("rpOwnerNone")}</td>
          <td class="rp-nowrap"><CiteButton fieldId={item.field.id} label={item.field.label} trace={item.trace} number={number(item.field.traceId)} /></td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
