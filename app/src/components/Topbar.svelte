<script lang="ts">
  import { nav, setDrawer } from "../lib/nav.svelte.ts";
  import { drugName, route, setLang, setTheme, tr, ui } from "../lib/state.svelte.ts";
  import { t as monitorText } from "../lib/strings/monitor.ts";
  import { t3c } from "../lib/strings/live3c.ts";
  import DrugSearch from "./live/DrugSearch.svelte";

  const title = $derived.by(() => {
    const r = route.current;
    if (r.name === "live") return r.ingredient;
    if (r.name === "drug") return drugName(r.id);
    if (r.name === "monitor") return monitorText("monNav");
    if (r.name === "compare") return tr("cmpNav");
    if (r.name === "passages") return t3c("psgNav");
    if (r.name === "replay" || r.name === "replayCase") return tr("navReplay");
    if (r.name === "portfolio") return tr("navPortfolio");
    if (r.name === "place") return r.place === "fto" ? tr("navFto") : r.place === "scout" ? tr("navScout") : tr("modPatent");
    return tr("navDossiers");
  });
</script>

<header class="topbar appbar">
  <button type="button" class="nav-burger" aria-label={tr("navMenuOpen")} aria-controls="sidenav" aria-expanded={nav.open} onclick={() => setDrawer(true)}>
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
  </button>
  <p class="appbar-title" lang={route.current.name === "live" || route.current.name === "drug" ? "en" : undefined}>{title}</p>
  {#if route.current.name !== "start"}
    <DrugSearch variant="topbar" />
  {:else}
    <span class="appbar-gap"></span>
  {/if}
  <div class="tools">
    <button type="button" class="tour-trigger" data-mw-tour-open
      aria-label={ui.lang === "th" ? "เล่นวิดีโอแนะนำอีกครั้ง" : "Replay introduction video"}
      title={ui.lang === "th" ? "เล่นวิดีโอแนะนำอีกครั้ง" : "Replay introduction video"}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/>
        <path d="M10 9v6l5-3z" fill="currentColor"/>
      </svg>
    </button>
    <div class="seg" role="group" aria-label={tr("theme")}>
      <button type="button" aria-pressed={ui.theme === "light"} aria-label={tr("themeLight")} onclick={() => setTheme("light")}><svg class="icon" aria-hidden="true"><use href="#i-sun"/></svg></button>
      <button type="button" aria-pressed={ui.theme === "dark"} aria-label={tr("themeDark")} onclick={() => setTheme("dark")}><svg class="icon" aria-hidden="true"><use href="#i-moon"/></svg></button>
    </div>
    <div class="seg" role="group" aria-label={tr("language")}>
      <button type="button" aria-pressed={ui.lang === "en"} lang="en" onclick={() => setLang("en")}>EN</button>
      <button type="button" aria-pressed={ui.lang === "th"} lang="th" onclick={() => setLang("th")}>ไทย</button>
    </div>
  </div>
</header>
