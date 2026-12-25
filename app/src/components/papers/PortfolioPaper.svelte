<script lang="ts">
  import { portfolioReport, portfolioStates, recorded, type PaperForm } from "../../lib/papers/model.ts";
  import type { ModuleView } from "../../lib/g3/index.ts";
  import { word } from "../../lib/papers/words.ts";
  import type { PaperStrings } from "../../lib/strings/papers.ts";
  import { ui } from "../../lib/state.svelte.ts";

  let { view, scout, form, t }: { view: ModuleView; scout: ModuleView; form: PaperForm; t: PaperStrings } = $props();
  const ids = $derived([...new Set(view.rows.map(row => String(row.importId)))]);
  const batch = $derived(ids.includes(form.batch) ? form.batch : ids[0]);
  const report = $derived(portfolioReport(view.rows, batch, scout.rows));
</script>

{#if !ids.length}
  <p>{t.noPortfolio} <a href="#/portfolio">{t.openPortfolio}</a></p>
{:else}
  <dl class="record"><dt>{t.batch}</dt><dd>{batch}</dd></dl>
  <table class="narrow">
    <thead><tr><th>{t.state}</th><th class="num">{t.rows}</th></tr></thead>
    <tbody>
      {#each portfolioStates as state}
        <tr><td>{word(state, ui.lang, t.missing)}</td><td class="num">{report.counts[state].toLocaleString(ui.lang)}</td></tr>
      {/each}
      <tr><th scope="row">{t.total}</th><td class="num"><b>{report.total.toLocaleString(ui.lang)}</b></td></tr>
    </tbody>
  </table>
  <section>
    <h3>{t.imported}</h3>
    <table>
      <thead><tr><th>{t.original}</th><th>{t.state}</th><th class="num">{t.queue}</th></tr></thead>
      <tbody>
        {#each report.rows as item}
          <tr>
            <td>{recorded(item.row.original, t.missing)}</td>
            <td>{word(item.state, ui.lang, t.missing)}</td>
            <td class="num">{item.position === null ? t.notQueued : item.position}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
{/if}
