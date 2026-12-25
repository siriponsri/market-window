<script lang="ts">
  import { nav, setDrawer, toggleCollapsed } from "../lib/nav.svelte.ts";
  import { papersHash, portfolioHash, replayHash, route, tr, ui } from "../lib/state.svelte.ts";
  import { t as monitorText } from "../lib/strings/monitor.ts";
  import { t3c } from "../lib/strings/live3c.ts";
  import Rail from "./Rail.svelte";

  const name = $derived(route.current.name);
  const place = $derived(route.current.name === "place" ? route.current.place : "");

  type Item = { href: string; icon: string; label: string; current: boolean };
  const groups = $derived<{ heading: string; items: Item[] }[]>([
    {
      heading: tr("navGroupResearch"),
      items: [
        { href: "#/", icon: "overview", label: tr("navDossiers"), current: name === "start" || name === "drug" || name === "live" },
        { href: "#/scout", icon: "scout", label: tr("navScout"), current: place === "scout" },
        { href: "#/patent", icon: "patent", label: tr("modPatent"), current: place === "patent" },
        { href: "#/passages", icon: "research", label: t3c("psgNav"), current: name === "passages" },
      ],
    },
    {
      heading: tr("navGroupFollow"),
      items: [
        { href: "#/monitor", icon: "market", label: monitorText("monNav"), current: name === "monitor" },
        { href: replayHash(), icon: "flask", label: tr("navReplay"), current: name === "replay" || name === "replayCase" },
      ],
    },
    {
      heading: tr("navGroupTools"),
      items: [
        { href: "#/compare", icon: "competitor", label: tr("cmpNav"), current: name === "compare" },
        { href: "#/fto", icon: "fto", label: tr("navFto"), current: place === "fto" },
        { href: portfolioHash(), icon: "portfolio", label: tr("navPortfolio"), current: name === "portfolio" },
        { href: papersHash(), icon: "document", label: ui.lang === "th" ? "เอกสารงาน" : "Working documents", current: name === "papers" },
        { href: "#/workspace", icon: "transfer", label: ui.lang === "th" ? "สำรองและย้ายงาน" : "Back up and move", current: name === "workspace" },
        { href: "/manual/", icon: "research", label: ui.lang === "th" ? "คู่มือ" : "Manual", current: false },
      ],
    },
  ]);

  // Close the phone drawer after any navigation.
  $effect(() => {
    void route.current;
    setDrawer(false);
  });
</script>

<button type="button" class="nav-scrim" class:show={nav.open} tabindex="-1" aria-hidden="true" onclick={() => setDrawer(false)}></button>
<aside class="sidenav" class:open={nav.open} class:min={nav.collapsed} id="sidenav" aria-label={tr("navMain")}>
  <div class="sidenav-head">
    <a class="wordmark" href="#/" aria-label="Market Window"><svg class="logo" aria-hidden="true"><use href="#i-logo"/></svg><span class="wm-text">Market Window</span></a>
    <button type="button" class="nav-x" aria-label={tr("navMenuClose")} onclick={() => setDrawer(false)}><svg class="icon" aria-hidden="true"><use href="#i-close"/></svg></button>
  </div>
  <nav class="sidenav-groups" aria-label={tr("navMain")}>
    {#each groups as group}
      <div class="sn-group">
        <p class="sn-heading">{group.heading}</p>
        {#each group.items as item}
          <a href={item.href} aria-current={item.current ? "page" : undefined} title={item.label}>
            <svg class="icon" aria-hidden="true"><use href={`#i-${item.icon}`}/></svg><span class="sn-label">{item.label}</span>
          </a>
        {/each}
      </div>
    {/each}
  </nav>
  {#if route.current.name === "drug"}
    <div class="sn-case">
      <p class="sn-heading">{tr("navCase")}</p>
      <Rail id={route.current.id} module={route.current.module} target={route.current.target} />
    </div>
  {/if}
  <button type="button" class="sn-collapse" aria-pressed={nav.collapsed} onclick={toggleCollapsed}>
    <svg class="icon chev" aria-hidden="true" viewBox="0 0 24 24"><path d="M14.5 5 7.5 12l7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span class="sn-label">{nav.collapsed ? tr("navExpand") : tr("navCollapse")}</span>
  </button>
</aside>
