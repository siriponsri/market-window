<script lang="ts">
  import { onMount } from "svelte";
  import { createBackend, type Backend } from "./lib/backend.ts";
  import type { PackSummary } from "./lib/view.ts";
  import { formatDay } from "./lib/dates.ts";
  import { consumeOverviewFocus, route, syncRoute, tr, ui } from "./lib/state.svelte.ts";
  import Topbar from "./components/Topbar.svelte";
  import Rail from "./components/Rail.svelte";
  import Start from "./components/Start.svelte";
  import Dossier from "./components/Dossier.svelte";
  import Replay from "./components/Replay.svelte";
  import ReplayCase from "./components/ReplayCase.svelte";
  import ModuleHost from "./components/g3/a/ModuleHost.svelte";
  import type { G3Slug } from "./lib/state.svelte.ts";
  import Drawer from "./components/Drawer.svelte";
  import Research from "./components/research/Research.svelte";
  import Locator from "./components/locator/Locator.svelte";

  const backend: Backend = createBackend();

  type Pack = { status: "loading" } | { status: "ready"; summary: PackSummary } | { status: "error"; message: string };
  let pack = $state<Pack>({ status: "loading" });

  async function load() {
    pack = { status: "loading" };
    try {
      pack = { status: "ready", summary: await backend.summary() };
    } catch (error) {
      pack = { status: "error", message: error instanceof Error ? error.message : String(error) };
    }
  }

  onMount(() => {
    syncRoute();
    void load();
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  });

  const inDossier = $derived(route.current.name === "drug");

  // Focus the destination heading once after an intentional drill-down from an Overview
  // evidence link. Module headings can appear after their data loads, so wait with a
  // MutationObserver and a short rAF poll, then fall back to #main after about 2 s.
  $effect(() => {
    const current = route.current;
    if (pack.status !== "ready") return;
    if (current.name !== "drug") {
      consumeOverviewFocus("", "");
      return;
    }
    if (!consumeOverviewFocus(current.id, current.module)) return;

    const main = document.getElementById("main");
    if (!main) return;

    let finished = false;
    let observer: MutationObserver | null = null;
    let raf = 0;
    let started = 0;

    const stop = () => {
      observer?.disconnect();
      observer = null;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const focusHeading = (): boolean => {
      const heading = main.querySelector<HTMLElement>("h1");
      if (!heading) return false;
      if (!heading.hasAttribute("tabindex") && heading.tabIndex < 0) {
        heading.setAttribute("tabindex", "-1");
      }
      heading.focus();
      if (document.activeElement !== heading) return false;
      finished = true;
      stop();
      return true;
    };

    const finishWithMain = () => {
      if (finished) return;
      finished = true;
      stop();
      main.focus();
    };

    if (focusHeading()) return;

    started = performance.now();
    observer = new MutationObserver(() => {
      if (!finished) focusHeading();
    });
    observer.observe(main, { childList: true, subtree: true });

    const poll = (now: number) => {
      raf = 0;
      if (finished) return;
      if (focusHeading()) return;
      if (now - started >= 2000) {
        finishWithMain();
        return;
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);

    return () => {
      finished = true;
      stop();
    };
  });

  function observeFooterHeight(node: HTMLElement) {
    const root = document.documentElement;
    const update = () => root.style.setProperty("--footer-h", node.offsetHeight + "px");
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node, { box: "border-box" });
    return {
      destroy() {
        observer.disconnect();
        root.style.removeProperty("--footer-h");
      },
    };
  }
</script>

<svg class="sprite" width="0" height="0" aria-hidden="true" focusable="false"><defs>
  <symbol id="i-logo" viewBox="0 0 96 96"><rect width="96" height="96" rx="10" fill="#0b2545"/><path d="M24 14H58L72 28V82H24Z" fill="#fff"/><path d="M58 14V28H72Z" fill="#c9d6ea"/><rect x="45" y="25" width="14" height="47" fill="#0b5cad" opacity=".16"/><path d="M32 72H64" stroke="#0b2545" stroke-width="2" stroke-linecap="round" opacity=".35"/><polyline points="32,64 40,58 50,46 58,51 64,40" fill="none" stroke="#0b2545" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></symbol>
  <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></symbol>
  <symbol id="i-moon" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></symbol>
  <symbol id="i-close" viewBox="0 0 24 24"><path d="M18 6 6 18"/><path d="M6 6l12 12"/></symbol>
  <symbol id="i-warn" viewBox="0 0 24 24"><path d="M12 3 2 21h20L12 3z"/><path d="M12 10v5"/><path d="M12 18h.01"/></symbol>
  <symbol id="i-model" viewBox="0 0 24 24"><path d="M3 20h18"/><path d="M6 16V9M12 16V5M18 16v-5"/></symbol>
  <symbol id="i-check" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></symbol>
  <symbol id="i-flask" viewBox="0 0 24 24"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/></symbol>
  <symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></symbol>
</defs></svg>

<a class="skip" href="#main">{tr("skip")}</a>
<Topbar />
<div class="shell" class:solo={!inDossier}>
  {#if route.current.name === "drug"}
    <Rail id={route.current.id} module={route.current.module} target={route.current.target} />
  {/if}
  <main class="main" id="main" tabindex="-1">
    {#if pack.status === "loading"}
      <div class="state" role="status"><h2>{tr("loading")}</h2></div>
    {:else if pack.status === "error"}
      <div class="state" role="alert">
        <h2>{tr("packError")}</h2>
        <p>{tr("packErrorBody")} <code>{pack.message}</code></p>
        <button type="button" class="btn" onclick={load}>{tr("retry")}</button>
      </div>
    {:else if route.current.name === "start"}
      <Start {backend} summary={pack.summary} />
    {:else if route.current.name === "replay"}
      <Replay {backend} />
    {:else if route.current.name === "replayCase"}
      <ReplayCase {backend} id={route.current.id} />
    {:else if route.current.name === "portfolio"}
      <ModuleHost slug="portfolio" {backend} summary={pack.summary} />
    {:else if route.current.name === "place"}
      <ModuleHost slug={route.current.place} {backend} summary={pack.summary} />
    {:else if route.current.module === "research"}
      <Research {backend} summary={pack.summary} id={route.current.id} />
    {:else if route.current.module === "locator"}
      <Locator id={route.current.id} />
    {:else if route.current.module !== "overview"}
      <ModuleHost slug={route.current.module as G3Slug} drugId={route.current.id} target={route.current.target} {backend} summary={pack.summary} />
    {:else}
      <Dossier {backend} id={route.current.id} target={route.current.target} />
    {/if}
  </main>
</div>
<Drawer />
<footer class="legal" use:observeFooterHeight>
  <p><b>{tr("legal")}</b></p>
  {#if route.current.name === "replay" || route.current.name === "replayCase"}
    <p>{tr("legalReplay")}</p>
  {:else if pack.status === "ready"}
    <p>{tr("legalData", { n: pack.summary.roster_size, date: formatDay(pack.summary.cutoff, ui.lang) })}</p>
  {/if}
</footer>
