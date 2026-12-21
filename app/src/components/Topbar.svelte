<script lang="ts">
  import { route, setLang, setTheme, tr, ui } from "../lib/state.svelte.ts";
  import { t as monitorText } from "../lib/strings/monitor.ts";
  import DrugSearch from "./live/DrugSearch.svelte";
  import { t3c } from "../lib/strings/live3c.ts";
</script>

<header class="topbar">
  <a class="wordmark" href="#/" aria-label="Market Window"><svg class="logo" aria-hidden="true"><use href="#i-logo"/></svg><span>Market Window</span></a>
  <nav class="topnav" aria-label={tr("navMain")}>
    <a href="#/" aria-current={route.current.name === "start" || route.current.name === "drug" || route.current.name === "live" ? "page" : undefined}>{tr("navDossiers")}</a>
    <a href="#/monitor" aria-current={route.current.name === "monitor" ? "page" : undefined}>{monitorText("monNav")}</a>
    <a href="#/replay" aria-current={route.current.name === "replay" || route.current.name === "replayCase" ? "page" : undefined}>{tr("navReplay")}</a>
    <a href="#/compare" aria-current={route.current.name === "compare" ? "page" : undefined}>{tr("cmpNav")}</a>
    <a href="#/passages" aria-current={route.current.name === "passages" ? "page" : undefined}>{t3c("psgNav")}</a>
    <a href="#/scout" aria-current={route.current.name === "place" && route.current.place === "scout" ? "page" : undefined}>{tr("navScout")}</a>
    <a href="#/fto" aria-current={route.current.name === "place" && route.current.place === "fto" ? "page" : undefined}>{tr("navFto")}</a>
  </nav>
  <DrugSearch variant="topbar" />
  <div class="tools">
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
