<script lang="ts">
  import { isDesktop } from "../lib/backend.ts";

  let { href, children }: { href: string; children: import("svelte").Snippet } = $props();
  const desktop = isDesktop();
</script>

<!-- The desktop shell grants no opener permission, so external addresses show as text there. -->
{#if desktop}
  <span>{@render children()}: <span class="hash">{href.replace(/^https:\/\//, "")}</span></span>
{:else}
  <a {href} target="_blank" rel="noopener noreferrer">{@render children()}</a>
{/if}
