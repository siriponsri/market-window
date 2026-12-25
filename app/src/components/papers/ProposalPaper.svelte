<script lang="ts">
 import { proposalScenarios, recorded } from "../../lib/papers/model.ts";
 import type { ModuleView } from "../../lib/g3/index.ts";
 let { view, form, t, id }: { view: ModuleView; form: Record<string, any>; t: any; id: string } = $props();
 const selection = $derived(proposalScenarios(view, form.main || "", form.alternatives || []));
 const val = (v: unknown) => recorded(v, t.missing);
 const fields = ["unitsPerMonth", "sellingMonths", "unitPrice", "unitVariableCost", "fixedCost", "investment", "currency", "periodStart", "periodEnd"];
</script>
{#if view.rows.length === 0}<p>{t.noScenarios}</p><a href={'#/drug/' + encodeURIComponent(id) + '/studio'}>{t.studio}</a>{:else}
<p>{t.funding}: {val(form.funding || selection.requestedFunding)}</p><p>{t.owner}: {val(form.owner)}</p>
{#each [selection.main, ...selection.alternatives] as scenario}{#if scenario}<section><h2>{scenario.id}</h2>{#if scenario.synthetic === true}<p><b>{t.fictional}</b></p>{/if}<dl>{#each fields as field}<dt>{field}</dt><dd>{val(scenario[field])}</dd>{/each}{#each Object.entries((scenario.result ?? {}) as Record<string, unknown>) as [key, value]}<dt>{key}</dt><dd>{val(value)}</dd>{/each}</dl></section>{/if}{/each}
{#each [[t.assumptions, form.assumptions], [t.milestones, form.milestones], [t.stop, form.stop], [t.approval, form.approval]] as pair}<section><h2>{pair[0]}</h2><p class="pre">{val(pair[1])}</p></section>{/each}{/if}
