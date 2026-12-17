<script lang="ts">
  import type { Snippet } from "svelte";
  let { title, titleLang, pretitle, meta, action }: { title: string; titleLang?: string; pretitle?: Snippet; meta?: Snippet; action?: Snippet } = $props();
</script>

<header class="page-header">
  {#if pretitle}<div class="page-header-pretitle">{@render pretitle()}</div>{/if}
  <div class="page-header-row">
    <h1 lang={titleLang}>{title}</h1>
    {#if action}<div class="page-header-action">{@render action()}</div>{/if}
  </div>
  {#if meta}{@render meta()}{/if}
</header>

<style>
  .page-header { margin-bottom: var(--s4); }
  .page-header-pretitle { color: var(--muted); font-size: var(--t-sm); }
  .page-header-row { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--s2) var(--s4); }
  .page-header-row h1 { margin: 0; min-width: 0; }
</style>
