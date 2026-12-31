<script lang="ts">
  import { drugHash, emptyModules, moduleShown, portfolioHash, tr } from "../lib/state.svelte.ts";
  import type { Key } from "../lib/i18n.ts";

  let { id, module, target }: { id: string; module: string; target: string } = $props();

  let rail: HTMLElement;
  $effect(() => {
    void module;
    void emptyModules[id];
    if (rail && window.matchMedia('(max-width: 899.98px)').matches) {
      const active = rail.querySelector<HTMLElement>('[aria-current="page"]');
      active?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });

  const groups: { heading: Key; items: { key: string; label: Key }[] }[] = [
    { heading: "railCase", items: [{ key: "overview", label: "modOverview" }] },
    { heading: "railEvidence", items: [{ key: "research", label: "modResearch" }, { key: "locator", label: "modLocator" }] },
    { heading: "railMarketPatents", items: [
      { key: "market", label: "modMarket" }, { key: "scout", label: "modScout" },
      { key: "competitor", label: "modCompetitor" }, { key: "scientific", label: "modScientific" },
      { key: "regulatory", label: "modRegulatory" }, { key: "patent", label: "modPatent" },
    ] },
    { heading: "railWorkspace", items: [
      { key: "fto", label: "modFto" }, { key: "studio", label: "modStudio" },
    ] },
  ];
</script>

<aside class="rail" bind:this={rail} aria-label={tr("railLabel")}>
  <nav>
    {#each groups as group}
      <div class="rail-group">
        <p class="rail-heading">{tr(group.heading)}</p>
        {#each group.items.filter(({ key }) => moduleShown(id, key) || (key === module && !emptyModules[id])) as item (item.key)}
          <a href={drugHash(id, item.key, target)} aria-current={module === item.key ? "page" : undefined}><svg class="icon" aria-hidden="true"><use href={`#i-${item.key}`}/></svg><span>{tr(item.label)}</span></a>
        {/each}
        {#if group.heading === "railWorkspace"}
          <a href={portfolioHash()}><svg class="icon" aria-hidden="true"><use href="#i-portfolio"/></svg><span>{tr("navPortfolio")}</span></a>
        {/if}
      </div>
    {/each}
  </nav>
</aside>
