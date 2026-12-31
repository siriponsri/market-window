<script lang="ts">
  import { proposalScenarios, recorded, type PaperForm } from "../../lib/papers/model.ts";
  import { numberValue, scenarioName, word } from "../../lib/papers/words.ts";
  import { ui } from "../../lib/state.svelte.ts";
  import type { ProjectedRow } from "../../lib/g3/index.ts";
  import type { PaperStrings } from "../../lib/strings/papers.ts";

  let { rows, form, t, id }: { rows: ProjectedRow[]; form: PaperForm; t: PaperStrings; id: string } = $props();
  const selection = $derived(proposalScenarios({ rows }, form.main, form.alternatives));
  const scenarios = $derived([selection.main, ...selection.alternatives].filter((item): item is ProjectedRow => item !== null));
  const fields = [
    "unitsPerMonth", "sellingMonths", "unitPrice", "unitVariableCost", "fixedCost", "investment",
    "units", "revenue", "contribution", "netAfterInvestment", "simpleRoi", "breakEvenUnits",
  ];
  const quantities = new Set(["unitsPerMonth", "units", "breakEvenUnits"]);
  const texts = $derived([
    { title: t.assumptions, text: form.assumptions },
    { title: t.milestones, text: form.milestones },
    { title: t.stop, text: form.stop },
    { title: t.approval, text: form.approval },
  ]);
  const val = (value: unknown) => recorded(value, t.missing);
  const text = (value: unknown) => typeof value === "string" ? value : "";

  function unit(row: ProjectedRow, field: string) {
    if (field === "sellingMonths") return t.months;
    if (field === "simpleRoi") return "";
    return quantities.has(field) ? text(row.unit) || t.units : text(row.currency);
  }

  function value(row: ProjectedRow, field: string) {
    const result = row.result && typeof row.result === "object" ? row.result as Record<string, unknown> : {};
    const raw = row[field] ?? result[field] ?? result[field.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`)];
    return numberValue(raw, ui.lang, t.missing, unit(row, field));
  }
</script>

{#if !rows.some(row => row.synthetic !== true)}
  <p class="screen">{t.noScenarios} <a href={"#/drug/" + encodeURIComponent(id) + "/studio"}>{t.studio}</a></p>
{/if}
{#if rows.length}
  <dl class="record">
    <dt>{t.funding}</dt>
    <dd>{numberValue(form.funding || selection.requestedFunding, ui.lang, t.missing, text(selection.main?.currency))}</dd>
    <dt>{t.owner}</dt><dd>{val(form.owner)}</dd>
  </dl>
  {#if scenarios.length}
    <table>
      <thead>
        <tr>
          <th>{t.measure}</th>
          {#each scenarios as scenario}
            <th class="num">
              {scenarioName(scenario, ui.lang, t.missing)}
              {#if scenario.synthetic === true}<br />{t.fictional}{/if}
            </th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each fields as field}
          <tr>
            <th scope="row">{word(field, ui.lang, t.missing)}</th>
            {#each scenarios as scenario}<td class="num">{value(scenario, field)}</td>{/each}
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <p>{t.chooseScenario}</p>
  {/if}
  {#each texts as item}
    <section><h3>{item.title}</h3><p class="pre">{val(item.text)}</p></section>
  {/each}
{/if}
