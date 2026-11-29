<script lang="ts">
  import { closeCite, tr, ui } from "../lib/state.svelte.ts";
  import { formatDay } from "../lib/dates.ts";
  import ExtLink from "./ExtLink.svelte";

  let closeButton: HTMLButtonElement | undefined = $state();
  const open = $derived(ui.drawer !== null);

  $effect(() => {
    if (open) closeButton?.focus();
  });

  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape" && open) closeCite();
  }
</script>

<svelte:window onkeydown={onKey} />

<aside class="drawer" class:open aria-hidden={!open} aria-labelledby="drawer-h">
  <header>
    <h2 id="drawer-h">{tr("drawerTitle")} [{ui.drawer?.n ?? ""}]</h2>
    <button type="button" class="btn btn-2 btn-sm" bind:this={closeButton} onclick={closeCite} tabindex={open ? 0 : -1}>
      <svg class="icon" aria-hidden="true"><use href="#i-close"/></svg>{tr("close")}
    </button>
  </header>
  {#if ui.drawer}
    {@const c = ui.drawer}
    <div class="body">
      <dl>
        <dt>{tr("dClaim")}</dt><dd lang="en">{c.claim_id}</dd>
        <dt>{tr("dRole")}</dt><dd>{c.role === "observed" ? tr("roleObserved") : tr("roleModel")}</dd>
        <dt>{tr("dSource")}</dt><dd lang="en">{c.source.member}</dd>
        <dt>{tr("dIssuer")}</dt><dd lang="en">{c.source.issuer}</dd>
        <dt>{tr("dEdition")}</dt><dd>{c.source.edition}</dd>
        <dt>{tr("dPublished")}</dt><dd>{formatDay(c.source.published_on, ui.lang)}</dd>
        <dt>{tr("dRetrieved")}</dt><dd>{formatDay(c.source.retrieved_on, ui.lang)}</dd>
        <dt>{tr("dThrough")}</dt><dd>{formatDay(c.source.evidence_through, ui.lang)}</dd>
        <dt>{tr("dLocator")}</dt><dd class="hash" lang="en">{c.locator}</dd>
        <dt>{tr("dHash")}</dt><dd class="hash">{c.source.sha256}</dd>
        <dt>{tr("dLink")}</dt>
        <dd>
          {#if c.source.canonical_url}<ExtLink href={c.source.canonical_url}>{c.source.canonical_url.replace(/^https:\/\//, "")}</ExtLink>{:else}{tr("noLink")}{/if}
        </dd>
        <dt>{tr("dRights")}</dt><dd lang="en">{c.rights.license}. {c.rights.attribution}</dd>
        <dt>{tr("dState")}</dt><dd>{c.verification === "hash_matched" ? tr("stateHash") : tr("stateSynthetic")}</dd>
      </dl>
      <p class="small mt">{tr("drawerNote")}</p>
    </div>
  {/if}
</aside>
