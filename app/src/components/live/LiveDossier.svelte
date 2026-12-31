<script lang="ts">
  import {
    fetchOrangeBook,
    fetchScmd,
    fetchTrials,
    type Envelope,
    type OrangeBookData,
    type ScmdData,
    type TrialsData,
  } from "../../lib/live/index.ts";
  import { formatFetchTime, newestFetch } from "../../lib/liveDossier.ts";
  import { onMount } from "svelte";
  import { tr, ui } from "../../lib/state.svelte.ts";
  import FactsSection from "./FactsSection.svelte";
  import MarketSection from "./MarketSection.svelte";
  import ThaiPriceSection from "./ThaiPriceSection.svelte";
  import EgpSection from "./EgpSection.svelte";
  import CompetitorsSection from "./CompetitorsSection.svelte";
  import PatentsSection from "./PatentsSection.svelte";
  import ScientificSection from "./ScientificSection.svelte";
  import NextStepsSection from "./NextStepsSection.svelte";
  import AssistantPanel from "../assistant/AssistantPanel.svelte";

  import PreparedAlternatives from "./PreparedAlternatives.svelte";
  import type { Backend } from "../../lib/backend.ts";
  let { ingredient, typed, preparedBackend }: { ingredient: string; typed: string; preparedBackend?: Backend } = $props();

  let orange = $state<Envelope<OrangeBookData> | null>(null);
  let trials = $state<Envelope<TrialsData> | null>(null);
  let scmd = $state<Envelope<ScmdData> | null>(null);
  let orangeLoading = $state(true);
  let trialsLoading = $state(true);
  let scmdLoading = $state(true);
  let seq = 0;

  let printing = $state(false);
  $effect(() => {
    const on = () => {
      printing = true;
    };
    const off = () => {
      printing = false;
    };
    const mediaChange = (event: MediaQueryListEvent) => {
      printing = event.matches;
    };
    window.addEventListener("beforeprint", on);
    window.addEventListener("afterprint", off);
    const media = typeof matchMedia === "function" ? matchMedia("print") : null;
    media?.addEventListener("change", mediaChange);
    return () => {
      window.removeEventListener("beforeprint", on);
      window.removeEventListener("afterprint", off);
      media?.removeEventListener("change", mediaChange);
    };
  });

  async function loadOrange(name: string, mine: number) {
    orangeLoading = true;
    const result = await fetchOrangeBook(name);
    if (mine !== seq) return;
    orange = result;
    orangeLoading = false;
  }

  async function loadTrials(name: string, mine: number) {
    trialsLoading = true;
    const result = await fetchTrials(name, { pageSize: 100 });
    if (mine !== seq) return;
    trials = result;
    trialsLoading = false;
  }

  async function loadScmd(name: string, mine: number) {
    scmdLoading = true;
    const result = await fetchScmd(name, { monthsBack: 24, concurrency: 4 });
    if (mine !== seq) return;
    scmd = result;
    scmdLoading = false;
  }

  $effect(() => {
    const name = ingredient;
    const mine = ++seq;
    orange = null;
    trials = null;
    scmd = null;
    orangeLoading = true;
    trialsLoading = true;
    scmdLoading = true;
    void loadOrange(name, mine);
    void loadTrials(name, mine);
    void loadScmd(name, mine);
    return () => {
      if (seq === mine) seq += 1;
    };
  });

  function retryOrange() {
    void loadOrange(ingredient, seq);
  }
  function retryTrials() {
    void loadTrials(ingredient, seq);
  }
  function retryScmd() {
    void loadScmd(ingredient, seq);
  }

  const newest = $derived(newestFetch([orange, trials, scmd]));
  const typedName = $derived(typed.trim() || ingredient);
  const sections = $derived([
    { id: "market", label: tr("liveNavMarket") },
    { id: "thai", label: tr("liveNavThai") },
    { id: "comp", label: tr("liveNavComp") },
    { id: "pat", label: tr("liveNavPat") },
    { id: "trials", label: tr("liveNavTrials") },
    { id: "ask", label: tr("liveNavAsk") },
  ]);
  let active = $state("market");
  function jump(id: string) {
    const el = document.getElementById("sec-" + id);
    if (!el) return;
    if (id === "ask" && el instanceof HTMLDetailsElement) el.open = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }
  onMount(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      let current = "market";
      for (const section of sections) {
        const el = document.getElementById("sec-" + section.id);
        if (el && el.getBoundingClientRect().top <= 150) current = section.id;
      }
      active = current;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => window.removeEventListener("scroll", onScroll);
  });
</script>

<div class="live-page" data-testid="live-dossier">
  {#if preparedBackend && !orangeLoading && !trialsLoading && !scmdLoading && orange?.error && trials?.error && scmd?.error}
    <PreparedAlternatives backend={preparedBackend} query={typedName} />
  {/if}
  <FactsSection
    {ingredient}
    {typedName}
    newest={newest ? formatFetchTime(newest, ui.lang) : null}
    {orange}
    {trials}
    {orangeLoading}
    {trialsLoading}
    onRetryOrange={retryOrange}
    onRetryTrials={retryTrials}
  />
  <nav class="live-nav" aria-label={tr("liveNavLabel")}>
    {#each sections as section (section.id)}
      <button type="button" class:on={active === section.id} aria-current={active === section.id ? "true" : undefined} onclick={() => jump(section.id)}>{section.label}</button>
    {/each}
  </nav>
  <div class="live-sec" id="sec-market">
    <MarketSection env={scmd} loading={scmdLoading} onRetry={retryScmd} {printing} />
  </div>
  <div class="live-row" id="sec-thai">
    <ThaiPriceSection ingredient={ingredient} />
    <EgpSection ingredient={ingredient} />
  </div>
  <div class="live-row live-row-ci">
    <div class="live-sec" id="sec-comp"><CompetitorsSection env={orange} loading={orangeLoading} onRetry={retryOrange} {printing} /></div>
    <div class="live-sec" id="sec-pat"><PatentsSection env={orange} loading={orangeLoading} onRetry={retryOrange} {printing} /></div>
  </div>
  <div class="live-sec" id="sec-trials">
    <ScientificSection env={trials} loading={trialsLoading} onRetry={retryTrials} {printing} />
  </div>
  {#if !printing}
    <details class="live-ask" id="sec-ask">
      <summary>{tr("liveAskTitle")}</summary>
      <AssistantPanel dossier={{ ingredient, typed, orange, trials, scmd }} />
    </details>
  {/if}
  <NextStepsSection />
</div>
