<script lang="ts">
  import type { Backend, DossierView } from "../lib/backend.ts";
  import { nameOf } from "../lib/label.ts";
  import { formatDay } from "../lib/dates.ts";
  import { openCite, setTarget, tr, ui } from "../lib/state.svelte.ts";
  import LaunchWindow from "./LaunchWindow.svelte";
  import Facts from "./Facts.svelte";

  let { backend, id, target }: { backend: Backend; id: string; target: string } = $props();

  type Load = { status: "loading" } | { status: "ready"; view: DossierView } | { status: "missing" } | { status: "error"; message: string };
  let state = $state<Load>({ status: "loading" });
  let seq = 0;

  // A derived value only changes when the ID does, so typing a target never reloads the dossier.
  const wanted = $derived(id);

  $effect(() => {
    const mine = ++seq;
    const drugId = wanted;
    state = { status: "loading" };
    backend
      .dossier(drugId)
      .then((view) => {
        if (mine === seq) state = view ? { status: "ready", view } : { status: "missing" };
      })
      .catch((error) => {
        if (mine === seq) state = { status: "error", message: error instanceof Error ? error.message : String(error) };
      });
  });

  $effect(() => {
    document.title = state.status === "ready" ? `${nameOf(state.view.drug)} | Market Window` : "Market Window";
    return () => {
      document.title = "Market Window";
    };
  });
</script>

{#if state.status === "loading"}
  <div class="state" role="status"><h2>{tr("loading")}</h2></div>
{:else if state.status === "missing"}
  <div class="state"><h1>{tr("unknownDrug")}</h1><a class="btn btn-2" href="#/">{tr("backToSearch")}</a></div>
{:else if state.status === "error"}
  <div class="state" role="alert"><h2>{tr("packError")}</h2><p><code>{state.message}</code></p></div>
{:else}
  {@const view = state.view}
  {@const label = nameOf(view.drug)}
  {@const nameCite = view.citations.find((c) => c.n === view.drug.name_cite)}
  {@const lastHorizon = view.horizons[1]}
  <nav class="crumb" aria-label={tr("crumbLabel")}>
    <a href="#/">{tr("navDossiers")}</a><span aria-hidden="true">/</span><span lang="en">{label}</span>
  </nav>
  <h1 lang="en">{label}</h1>
  <p class="meta">
    <span>{tr("metaOrigin")} <b>{formatDay(view.window.cutoff, ui.lang)}</b></span>
    <span>{tr("metaRelease")} <b lang="en">{view.release.release_id} {view.release.release_version}</b></span>
    <span>{tr("metaMarket")} <b>{tr("metaMarketValue")}</b></span>
    <span>{tr("metaUnii")} <b data-testid="unii">{view.drug.active_moiety_unii.join(", ") || tr("metaNone")}</b></span>
    <span>{tr("metaNda")} <b lang="en">{view.drug.nda_ids.join(", ") || tr("metaNone")}</b></span>
  </p>
  {#if view.drug.aliases?.length}
    <p class="aliases small" data-testid="aliases">
      {tr("alsoKnown")}: <span lang="en">{view.drug.aliases.join(", ")}</span>{#if view.drug.alias_total > view.drug.aliases.length}, {tr("aliasMore", { n: view.drug.alias_total - view.drug.aliases.length })}{/if}
      {#if nameCite}<button type="button" class="cite" aria-expanded={ui.drawer?.n === nameCite.n} aria-label={tr("nameCiteLabel", { n: nameCite.n })} onclick={(e) => openCite(nameCite, e.currentTarget)}>[{nameCite.n}]</button>{/if}
    </p>
  {:else if nameCite}
    <p class="aliases small"><button type="button" class="cite" aria-label={tr("nameCiteLabel", { n: nameCite.n })} onclick={(e) => openCite(nameCite, e.currentTarget)}>{tr("nameSource")} [{nameCite.n}]</button></p>
  {/if}
  <div class="chips">
    {#if lastHorizon.budget === "inside"}<span class="chip chip-navy">{tr("budgetInside")}</span>
    {:else if lastHorizon.budget === "boundary"}<span class="chip">{tr("budgetBoundary")}</span>
    {:else}<span class="chip">{tr("budgetOutside")}</span>{/if}
    <span class="chip">{view.release.kind === "track_a" ? tr("chipTrackA") : tr("chipFixture")}</span>
  </div>

  <div class="grid-2">
    <div class="stack">
      <LaunchWindow {view} {target} onTarget={setTarget} />
      <Facts {view} />
    </div>
    <div class="stack">
      <section class="panel" aria-labelledby="n-h">
        <div class="panel-head"><h2 id="n-h">{tr("actionsTitle")}</h2><span class="panel-meta">{tr("actionsMeta")}</span></div>
        <p class="empty">{tr("actionsBody")}</p>
      </section>
    </div>
  </div>
{/if}
