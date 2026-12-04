<script lang="ts">
  import { drugHash, portfolioHash, tr } from "../lib/state.svelte.ts";
  import type { Key } from "../lib/i18n.ts";

  let { id, module, target }: { id: string; module: string; target: string } = $props();

  const groups: { key: string; label: Key }[][] = [
    [{ key: "overview", label: "modOverview" }, { key: "research", label: "modResearch" }, { key: "locator", label: "modLocator" }],
    [
      { key: "market", label: "modMarket" },
      { key: "scout", label: "modScout" },
      { key: "competitor", label: "modCompetitor" },
      { key: "scientific", label: "modScientific" },
      { key: "regulatory", label: "modRegulatory" },
    ],
    [
      { key: "patent", label: "modPatent" },
      { key: "fto", label: "modFto" },
      { key: "studio", label: "modStudio" },
    ],
  ];
</script>

<aside class="rail" aria-label={tr("railLabel")}>
  <nav>
    {#each groups as group, i}
      {#if i > 0}<hr />{/if}
      {#each group as item}
        <a href={drugHash(id, item.key, target)} aria-current={module === item.key ? "page" : undefined}>{tr(item.label)}</a>
      {/each}
    {/each}
    <hr />
    <a href={portfolioHash()}>{tr("navPortfolio")}</a>
  </nav>
</aside>
