<script lang="ts">
  import { onMount } from "svelte";
  import { createBackend, type Backend } from "./lib/backend.ts";
  import type { PackSummary } from "./lib/view.ts";
  import { formatDay } from "./lib/dates.ts";
  import { nameOf } from "./lib/label.ts";
  import { consumeOverviewFocus, drugNames, emptyModules, route, syncRoute, tr, ui } from "./lib/state.svelte.ts";
  import Topbar from "./components/Topbar.svelte";
  import SideNav from "./components/SideNav.svelte";
  import { initNav, nav } from "./lib/nav.svelte.ts";
  import { onNavigate, trackScroll } from "./lib/scroll.ts";
  import Start from "./components/Start.svelte";
  import Dossier from "./components/Dossier.svelte";
  import Replay from "./components/Replay.svelte";
  import ReplayCase from "./components/ReplayCase.svelte";
  import ModuleHost from "./components/g3/a/ModuleHost.svelte";
  import type { G3Slug } from "./lib/state.svelte.ts";
  import Drawer from "./components/Drawer.svelte";
  import Research from "./components/research/Research.svelte";
  import Locator from "./components/locator/Locator.svelte";
  import LiveDossier from "./components/live/LiveDossier.svelte";
  import Monitor from "./components/monitor/Monitor.svelte";
  import Compare from "./components/compare/Compare.svelte";
  import Papers from "./components/papers/Papers.svelte";
  import Workspace from "./components/workspace/Workspace.svelte";
  import PassageLocator from "./components/passages/PassageLocator.svelte";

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

  function onHashChange(event: HashChangeEvent) {
    syncRoute();
    onNavigate(event);
  }

  onMount(() => {
    initNav();
    syncRoute();
    const stopTracking = trackScroll();
    void load();
    window.addEventListener("hashchange", onHashChange);
    return () => {
      stopTracking();
      window.removeEventListener("hashchange", onHashChange);
    };
  });

  const motionPage = $derived.by(() => {
    const current = route.current;
    switch (current.name) {
      case "drug": return JSON.stringify([current.name, current.id, current.module]);
      case "live": return JSON.stringify([current.name, current.ingredient]);
      case "papers": return JSON.stringify([current.name, current.kind, current.id]);
      case "replayCase": return JSON.stringify([current.name, current.id]);
      case "place": return JSON.stringify([current.name, current.place]);
      default: return current.name;
    }
  });

  const inDossier = $derived(route.current.name === "drug");

  $effect(() => {
    const current = route.current;
    if (pack.status !== "ready" || current.name !== "drug") return;
    backend.dossier(current.id).then((found) => {
      if (found) drugNames[current.id] = nameOf(found.drug);
    }, () => {});
  });

  // Links to evidence pages without data for this drug stay hidden. If the check fails, every page is linked.
  const openDrug = $derived(route.current.name === "drug" ? route.current.id : "");
  $effect(() => {
    const id = openDrug;
    if (pack.status !== "ready" || !id) return;
    backend.g3.emptyModules(id).then((found) => (emptyModules[id] = found), () => (emptyModules[id] = []));
  });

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
    // The observer reports the first size as well, so mounting never forces a layout.
    const observer = new ResizeObserver(([entry]) => root.style.setProperty("--footer-h", entry.borderBoxSize[0].blockSize + "px"));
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
<symbol id="i-logo" viewBox="0 0 40 40"><g stroke="#173137" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
<path fill="#1cd7c7" d="M18 34C9 37 2 33 4 25Q-1 14 9 13C6 3 18 1 21 8C29 0 37 8 33 15C42 20 37 29 31 28C31 37 23 40 18 34Z"/>
<path fill="#fff" d="M16 15Q19 13 23 15L23 18L28 18L28 23L23 23L23 28L17 28L17 23L12 23L12 18L16 18Z"/>
</g></symbol>
  <symbol id="i-sun" viewBox="0 0 576 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M288-32c8.4 0 16.3 4.4 20.6 11.7L364.1 72.3 468.9 46c8.2-2 16.9 .4 22.8 6.3S500 67 498 75.1l-26.3 104.7 92.7 55.5c7.2 4.3 11.7 12.2 11.7 20.6s-4.4 16.3-11.7 20.6L471.7 332.1 498 436.8c2 8.2-.4 16.9-6.3 22.8S477 468 468.9 466l-104.7-26.3-55.5 92.7c-4.3 7.2-12.2 11.7-20.6 11.7s-16.3-4.4-20.6-11.7L211.9 439.7 107.2 466c-8.2 2-16.8-.4-22.8-6.3S76 445 78 436.8l26.2-104.7-92.6-55.5C4.4 272.2 0 264.4 0 256s4.4-16.3 11.7-20.6L104.3 179.9 78 75.1c-2-8.2 .3-16.8 6.3-22.8S99 44 107.2 46l104.7 26.2 55.5-92.6 1.8-2.6c4.5-5.7 11.4-9.1 18.8-9.1zm0 144a144 144 0 1 0 0 288 144 144 0 1 0 0-288zm0 240a96 96 0 1 1 0-192 96 96 0 1 1 0 192z"/></symbol>
  <symbol id="i-moon" viewBox="0 0 512 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M256 0C114.6 0 0 114.6 0 256S114.6 512 256 512c68.8 0 131.3-27.2 177.3-71.4 7.3-7 9.4-17.9 5.3-27.1s-13.7-14.9-23.8-14.1c-4.9 .4-9.8 .6-14.8 .6-101.6 0-184-82.4-184-184 0-72.1 41.5-134.6 102.1-164.8 9.1-4.5 14.3-14.3 13.1-24.4S322.6 8.5 312.7 6.3C294.4 2.2 275.4 0 256 0z"/></symbol>
  <symbol id="i-close" viewBox="0 0 384 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M55.1 73.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L147.2 256 9.9 393.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L192.5 301.3 329.9 438.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L237.8 256 375.1 118.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L192.5 210.7 55.1 73.4z"/></symbol>
  <symbol id="i-warn" viewBox="0 0 512 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M256 0c14.7 0 28.2 8.1 35.2 21l216 400c6.7 12.4 6.4 27.4-.8 39.5S486.1 480 472 480L40 480c-14.1 0-27.2-7.4-34.4-19.5s-7.5-27.1-.8-39.5l216-400c7-12.9 20.5-21 35.2-21zm0 352a32 32 0 1 0 0 64 32 32 0 1 0 0-64zm0-192c-18.2 0-32.7 15.5-31.4 33.7l7.4 104c.9 12.5 11.4 22.3 23.9 22.3 12.6 0 23-9.7 23.9-22.3l7.4-104c1.3-18.2-13.1-33.7-31.4-33.7z"/></symbol>
  <symbol id="i-model" viewBox="0 0 512 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M32 32c17.7 0 32 14.3 32 32l0 336c0 8.8 7.2 16 16 16l400 0c17.7 0 32 14.3 32 32s-14.3 32-32 32L80 480c-44.2 0-80-35.8-80-80L0 64C0 46.3 14.3 32 32 32zM144 224c17.7 0 32 14.3 32 32l0 64c0 17.7-14.3 32-32 32s-32-14.3-32-32l0-64c0-17.7 14.3-32 32-32zm144-64l0 160c0 17.7-14.3 32-32 32s-32-14.3-32-32l0-160c0-17.7 14.3-32 32-32s32 14.3 32 32zm80 32c17.7 0 32 14.3 32 32l0 96c0 17.7-14.3 32-32 32s-32-14.3-32-32l0-96c0-17.7 14.3-32 32-32zM512 96l0 224c0 17.7-14.3 32-32 32s-32-14.3-32-32l0-224c0-17.7 14.3-32 32-32s32 14.3 32 32z"/></symbol>
  <symbol id="i-check" viewBox="0 0 448 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M434.8 70.1c14.3 10.4 17.5 30.4 7.1 44.7l-256 352c-5.5 7.6-14 12.3-23.4 13.1s-18.5-2.7-25.1-9.3l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l101.5 101.5 234-321.7c10.4-14.3 30.4-17.5 44.7-7.1z"/></symbol>
  <symbol id="i-flask" viewBox="0 0 448 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M288 0L128 0C110.3 0 96 14.3 96 32s14.3 32 32 32L128 215.5 7.5 426.3C2.6 435 0 444.7 0 454.7 0 486.4 25.6 512 57.3 512l333.4 0c31.6 0 57.3-25.6 57.3-57.3 0-10-2.6-19.8-7.5-28.4L320 215.5 320 64c17.7 0 32-14.3 32-32S337.7 0 320 0L288 0zM192 215.5l0-151.5 64 0 0 151.5c0 11.1 2.9 22.1 8.4 31.8l41.6 72.7-164 0 41.6-72.7c5.5-9.7 8.4-20.6 8.4-31.8z"/></symbol>
  <symbol id="i-lock" viewBox="0 0 384 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M128 96l0 64 128 0 0-64c0-35.3-28.7-64-64-64s-64 28.7-64 64zM64 160l0-64C64 25.3 121.3-32 192-32S320 25.3 320 96l0 64c35.3 0 64 28.7 64 64l0 224c0 35.3-28.7 64-64 64L64 512c-35.3 0-64-28.7-64-64L0 224c0-35.3 28.7-64 64-64z"/></symbol>
  <symbol id="i-overview" viewBox="0 0 512 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M277.8 8.6c-12.3-11.4-31.3-11.4-43.5 0l-224 208c-9.6 9-12.8 22.9-8 35.1S18.8 272 32 272l16 0 0 176c0 35.3 28.7 64 64 64l288 0c35.3 0 64-28.7 64-64l0-176 16 0c13.2 0 25-8.1 29.8-20.3s1.6-26.2-8-35.1l-224-208zM240 320l32 0c26.5 0 48 21.5 48 48l0 96-128 0 0-96c0-26.5 21.5-48 48-48z"/></symbol>
  <symbol id="i-research" viewBox="0 0 512 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M256 141.3l0 309.3 .5-.2C311.1 427.7 369.7 416 428.8 416l19.2 0 0-320-19.2 0c-42.2 0-84.1 8.4-123.1 24.6-16.8 7-33.4 13.9-49.7 20.7zM230.9 61.5L256 72 281.1 61.5C327.9 42 378.1 32 428.8 32L464 32c26.5 0 48 21.5 48 48l0 352c0 26.5-21.5 48-48 48l-35.2 0c-50.7 0-100.9 10-147.7 29.5l-12.8 5.3c-7.9 3.3-16.7 3.3-24.6 0l-12.8-5.3C184.1 490 133.9 480 83.2 480L48 480c-26.5 0-48-21.5-48-48L0 80C0 53.5 21.5 32 48 32l35.2 0c50.7 0 100.9 10 147.7 29.5z"/></symbol>
  <symbol id="i-locator" viewBox="0 0 512 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M416 208c0 45.9-14.9 88.3-40 122.7L502.6 457.4c12.5 12.5 12.5 32.8 0 45.3s-32.8 12.5-45.3 0L330.7 376C296.3 401.1 253.9 416 208 416 93.1 416 0 322.9 0 208S93.1 0 208 0 416 93.1 416 208zM208 352a144 144 0 1 0 0-288 144 144 0 1 0 0 288z"/></symbol>
  <symbol id="i-market" viewBox="0 0 512 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M64 64c0-17.7-14.3-32-32-32S0 46.3 0 64L0 400c0 44.2 35.8 80 80 80l400 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 416c-8.8 0-16-7.2-16-16L64 64zm406.6 86.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L320 210.7 262.6 153.4c-12.5-12.5-32.8-12.5-45.3 0l-96 96c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l73.4-73.4 57.4 57.4c12.5 12.5 32.8 12.5 45.3 0l128-128z"/></symbol>
  <symbol id="i-scout" viewBox="0 0 512 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M256 512a256 256 0 1 0 0-512 256 256 0 1 0 0 512zm50.7-186.9L162.4 380.6c-19.4 7.5-38.5-11.6-31-31l55.5-144.3c3.3-8.5 9.9-15.1 18.4-18.4l144.3-55.5c19.4-7.5 38.5 11.6 31 31L325.1 306.7c-3.2 8.5-9.9 15.1-18.4 18.4zM288 256a32 32 0 1 0 -64 0 32 32 0 1 0 64 0z"/></symbol>
  <symbol id="i-competitor" viewBox="0 0 640 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M320 16a104 104 0 1 1 0 208 104 104 0 1 1 0-208zM96 88a72 72 0 1 1 0 144 72 72 0 1 1 0-144zM0 416c0-70.7 57.3-128 128-128 12.8 0 25.2 1.9 36.9 5.4-32.9 36.8-52.9 85.4-52.9 138.6l0 16c0 11.4 2.4 22.2 6.7 32L32 480c-17.7 0-32-14.3-32-32l0-32zm521.3 64c4.3-9.8 6.7-20.6 6.7-32l0-16c0-53.2-20-101.8-52.9-138.6 11.7-3.5 24.1-5.4 36.9-5.4 70.7 0 128 57.3 128 128l0 32c0 17.7-14.3 32-32 32l-86.7 0zM472 160a72 72 0 1 1 144 0 72 72 0 1 1 -144 0zM160 432c0-88.4 71.6-160 160-160s160 71.6 160 160l0 16c0 17.7-14.3 32-32 32l-256 0c-17.7 0-32-14.3-32-32l0-16z"/></symbol>
  <symbol id="i-scientific" viewBox="0 0 448 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M288 0L128 0C110.3 0 96 14.3 96 32s14.3 32 32 32L128 215.5 7.5 426.3C2.6 435 0 444.7 0 454.7 0 486.4 25.6 512 57.3 512l333.4 0c31.6 0 57.3-25.6 57.3-57.3 0-10-2.6-19.8-7.5-28.4L320 215.5 320 64c17.7 0 32-14.3 32-32S337.7 0 320 0L288 0zM192 215.5l0-151.5 64 0 0 151.5c0 11.1 2.9 22.1 8.4 31.8l41.6 72.7-164 0 41.6-72.7c5.5-9.7 8.4-20.6 8.4-31.8z"/></symbol>
  <symbol id="i-regulatory" viewBox="0 0 640 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M384 32l128 0c17.7 0 32 14.3 32 32s-14.3 32-32 32L398.4 96c-5.2 25.8-22.9 47.1-46.4 57.3l0 294.7 160 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-384 0c-17.7 0-32-14.3-32-32s14.3-32 32-32l160 0 0-294.7c-23.5-10.3-41.2-31.6-46.4-57.3L128 96c-17.7 0-32-14.3-32-32s14.3-32 32-32l128 0c14.6-19.4 37.8-32 64-32s49.4 12.6 64 32zm55.6 288L584.4 320 512 195.8 439.6 320zM512 416c-62.9 0-115.2-34-126-78.9-2.6-11 1-22.3 6.7-32.1l95.2-163.2c5-8.6 14.2-13.8 24.1-13.8s19.1 5.3 24.1 13.8l95.2 163.2c5.7 9.8 9.3 21.1 6.7 32.1-10.8 44.8-63.1 78.9-126 78.9zM126.8 195.8L54.4 320 199.3 320 126.8 195.8zM.9 337.1c-2.6-11 1-22.3 6.7-32.1l95.2-163.2c5-8.6 14.2-13.8 24.1-13.8s19.1 5.3 24.1 13.8l95.2 163.2c5.7 9.8 9.3 21.1 6.7 32.1-10.8 44.8-63.1 78.9-126 78.9S11.7 382 .9 337.1z"/></symbol>
  <symbol id="i-patent" viewBox="0 0 384 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M0 64C0 28.7 28.7 0 64 0L213.5 0c17 0 33.3 6.7 45.3 18.7L365.3 125.3c12 12 18.7 28.3 18.7 45.3L384 448c0 35.3-28.7 64-64 64L64 512c-35.3 0-64-28.7-64-64L0 64zm208-5.5l0 93.5c0 13.3 10.7 24 24 24L325.5 176 208 58.5zM88 64C74.7 64 64 74.7 64 88s10.7 24 24 24l48 0c13.3 0 24-10.7 24-24s-10.7-24-24-24L88 64zm0 96c-13.3 0-24 10.7-24 24s10.7 24 24 24l48 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-48 0zm70.3 160c-11.3 0-21.9 5.1-28.9 13.9L69.3 409c-8.3 10.3-6.6 25.5 3.7 33.7s25.5 6.6 33.7-3.8l47.1-58.8 15.2 50.7c3 10.2 12.4 17.1 23 17.1l104 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-86.1 0-16.1-53.6c-4.7-15.7-19.1-26.4-35.5-26.4z"/></symbol>
  <symbol id="i-fto" viewBox="0 0 512 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M256 0c4.6 0 9.2 1 13.4 2.9L457.8 82.8c22 9.3 38.4 31 38.3 57.2-.5 99.2-41.3 280.7-213.6 363.2-16.7 8-36.1 8-52.8 0-172.4-82.5-213.1-264-213.6-363.2-.1-26.2 16.3-47.9 38.3-57.2L242.7 2.9C246.9 1 251.4 0 256 0zm0 66.8l0 378.1c138-66.8 175.1-214.8 176-303.4l-176-74.6 0 0z"/></symbol>
  <symbol id="i-studio" viewBox="0 0 512 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M32 64C14.3 64 0 78.3 0 96s14.3 32 32 32l86.7 0c12.3 28.3 40.5 48 73.3 48s61-19.7 73.3-48L480 128c17.7 0 32-14.3 32-32s-14.3-32-32-32L265.3 64C253 35.7 224.8 16 192 16s-61 19.7-73.3 48L32 64zm0 160c-17.7 0-32 14.3-32 32s14.3 32 32 32l246.7 0c12.3 28.3 40.5 48 73.3 48s61-19.7 73.3-48l54.7 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-54.7 0c-12.3-28.3-40.5-48-73.3-48s-61 19.7-73.3 48L32 224zm0 160c-17.7 0-32 14.3-32 32s14.3 32 32 32l54.7 0c12.3 28.3 40.5 48 73.3 48s61-19.7 73.3-48L480 448c17.7 0 32-14.3 32-32s-14.3-32-32-32l-246.7 0c-12.3-28.3-40.5-48-73.3-48s-61 19.7-73.3 48L32 384z"/></symbol>
  <symbol id="i-portfolio" viewBox="0 0 512 512"><!--! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. --><path fill="currentColor" d="M200 48l112 0c4.4 0 8 3.6 8 8l0 40-128 0 0-40c0-4.4 3.6-8 8-8zm-56 8l0 40-80 0C28.7 96 0 124.7 0 160l0 96 512 0 0-96c0-35.3-28.7-64-64-64l-80 0 0-40c0-30.9-25.1-56-56-56L200 0c-30.9 0-56 25.1-56 56zM512 304l-192 0 0 16c0 17.7-14.3 32-32 32l-64 0c-17.7 0-32-14.3-32-32l0-16-192 0 0 112c0 35.3 28.7 64 64 64l384 0c35.3 0 64-28.7 64-64l0-112z"/></symbol>
<symbol id="i-document" viewBox="0 0 512 512"><path fill="none" stroke="currentColor" stroke-width="44" stroke-linejoin="round" stroke-linecap="round" d="M120 40h180l112 112v320H120zM296 44v112h112M184 264h144M184 352h144"/></symbol>
<symbol id="i-transfer" viewBox="0 0 512 512"><path fill="none" stroke="currentColor" stroke-width="44" stroke-linejoin="round" stroke-linecap="round" d="M56 320v136h400V320M256 336V56M152 160 256 56l104 104"/></symbol>
</defs></svg>

<a class="skip" href="#main">{tr("skip")}</a>
<div class="app" class:min={nav.collapsed}>
<SideNav />
<div class="app-col">
<Topbar />
<div class="shell solo">
  <main class="main" id="main" tabindex="-1">
    {#key motionPage}
      <span class="route-trace" aria-hidden="true"></span>
    {/key}
    {#if route.current.name === "live"}
      <LiveDossier preparedBackend={pack.status === "ready" ? backend : undefined} ingredient={route.current.ingredient} typed={route.current.typed} />
    {:else if route.current.name === "monitor"}
      <Monitor />
    {:else if route.current.name === "compare"}
      <Compare />
    {:else if route.current.name === "passages"}
      <PassageLocator />
    {:else if pack.status === "loading"}
      <div class="state" role="status"><h2>{tr("loading")}</h2></div>
    {:else if pack.status === "error"}
      {#if route.current.name === "start"}
        <Start {backend} summary={null} packError={pack.message} onRetry={load} />
      {:else}
        <div class="state" role="alert">
          <h2>{tr("packError")}</h2>
          <p>{tr("packErrorBody")} <code>{pack.message}</code></p>
          <button type="button" class="btn" onclick={load}>{tr("retry")}</button>
        </div>
      {/if}
    {:else if route.current.name === "start"}
      <Start {backend} summary={pack.summary} packError="" onRetry={load} />
    {:else if route.current.name === "replay"}
      <Replay {backend} />
    {:else if route.current.name === "replayCase"}
      <ReplayCase {backend} id={route.current.id} />
    {:else if route.current.name === "portfolio"}
      <ModuleHost slug="portfolio" {backend} summary={pack.summary} />
    {:else if route.current.name === "papers"}
      <Papers {backend} summary={pack.summary} kind={route.current.kind} id={route.current.id} />
    {:else if route.current.name === "workspace"}
      <Workspace {backend} summary={pack.summary} />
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
<footer class="legal" use:observeFooterHeight>
  <p><b><span class="legal-full">{tr("legal")}</span><span class="legal-short">{tr("legalShort")}</span></b></p>
  {#if route.current.name === "live"}
    <p class="legal-data">{tr("liveFooter")}</p>
  {:else if route.current.name === "replay" || route.current.name === "replayCase"}
    <p class="legal-data">{tr("legalReplay")}</p>
  {:else if route.current.name !== "monitor" && pack.status === "ready"}
    <p class="legal-data">{tr("legalData", { n: pack.summary.roster_size, date: formatDay(pack.summary.cutoff, ui.lang) })}</p>
  {/if}
</footer>
</div>
</div>
<Drawer />
