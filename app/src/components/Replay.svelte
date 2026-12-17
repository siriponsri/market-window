<script lang="ts">
  import PageHeader from "./PageHeader.svelte";
  import type { Backend, ReplayListView } from "../lib/backend.ts";
  import { formatDay } from "../lib/dates.ts";
  import { replayHash, tr, ui } from "../lib/state.svelte.ts";

  let { backend }: { backend: Backend } = $props();

  type Load = { status: "loading" } | { status: "ready"; view: ReplayListView } | { status: "error"; message: string };
  let state = $state<Load>({ status: "loading" });

  $effect(() => {
    backend
      .replayCases()
      .then((view) => (state = { status: "ready", view }))
      .catch((error) => (state = { status: "error", message: error instanceof Error ? error.message : String(error) }));
  });

  $effect(() => {
    document.title = `${tr("replayTitle")} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });
</script>

{#if state.status === "loading"}
  <div class="state" role="status"><h2>{tr("loading")}</h2></div>
{:else if state.status === "error"}
  <div class="state" role="alert"><h2>{tr("packError")}</h2><p><code>{state.message}</code></p></div>
{:else}
  {@const s = state.view.summary}
  {@const date = formatDay(s.as_of, ui.lang)}
  <PageHeader title={tr("replayTitle")}>
    {#snippet pretitle()}<p>{tr("replayCrumb")}</p>{/snippet}
    {#snippet meta()}<p class="asof" data-testid="replay-banner">{tr("replayBanner", { date })}</p>{/snippet}
  </PageHeader>
  <p class="lede mt">{tr("replayLede", { date, n: s.case_count, m: s.window_months })}</p>

  <section class="panel mt" aria-labelledby="rc-h">
    <div class="panel-head"><h2 id="rc-h">{tr("replayCasesTitle")}</h2><span class="panel-meta">{tr("replayCasesMeta", { date })}</span></div>
    <ul class="caselist">
      {#each state.view.cases as c (c.drug_id)}
        <li><a class="drug" lang="en" href={replayHash(c.drug_id)}>{c.display_name}</a><span class="small">{tr("replayOpen")}</span></li>
      {/each}
    </ul>
  </section>
{/if}
