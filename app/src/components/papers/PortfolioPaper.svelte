<script lang="ts">
 import { portfolioReport, portfolioStates, recorded } from "../../lib/papers/model.ts";
 import type { ModuleView } from "../../lib/g3/index.ts";
 let { view, scout, form, t }: { view: ModuleView; scout: ModuleView; form: Record<string, any>; t: any } = $props();
 const ids = $derived([...new Set(view.rows.map(r => String(r.importId)))]);
 const report = $derived(portfolioReport(view.rows, form.batch || ids[0] || "", scout.rows));
</script>
{#if !ids.length}<p>{t.noPortfolio}</p><a href="#/portfolio">{t.openPortfolio}</a>{:else}<p>{t.batch}: {form.batch || ids[0]}</p><p>{t.total}: {report.total}</p><p>{#each portfolioStates as state}{state}: {report.counts[state]}  {/each}</p><table><thead><tr><th>{t.original}</th><th>{t.state}</th><th>{t.queue}</th></tr></thead><tbody>{#each report.rows as item}<tr><td>{recorded(item.row.original,t.missing)}</td><td>{item.state}</td><td>{recorded(item.position,t.missing)}</td></tr>{/each}</tbody></table>{/if}
