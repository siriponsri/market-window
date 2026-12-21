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
  import { tr, ui } from "../../lib/state.svelte.ts";
  import PageHeader from "../PageHeader.svelte";
  import FactsSection from "./FactsSection.svelte";
  import MarketSection from "./MarketSection.svelte";
  import ThaiPriceSection from "./ThaiPriceSection.svelte";
  import EgpSection from "./EgpSection.svelte";
  import CompetitorsSection from "./CompetitorsSection.svelte";
  import PatentsSection from "./PatentsSection.svelte";
  import ScientificSection from "./ScientificSection.svelte";
  import NextStepsSection from "./NextStepsSection.svelte";
  import AssistantPanel from "../assistant/AssistantPanel.svelte";

  let { ingredient, typed }: { ingredient: string; typed: string } = $props();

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
</script>

<PageHeader title={ingredient} titleLang="en">
  {#snippet pretitle()}
    <p class="live-pretitle">
      <span class="live-mode-label">{tr("liveModeLabel")}</span>
      <a href="#/">{tr("liveBackToPacks")}</a>
    </p>
  {/snippet}
  {#snippet meta()}
    <p class="meta live-header-meta">
      <span>{tr("liveTypedName", { name: typedName })}</span>
      <span>{newest ? tr("liveNewestFetch", { time: formatFetchTime(newest, ui.lang) }) : tr("liveFetching")}</span>
    </p>
  {/snippet}
</PageHeader>

<div class="live-page" data-testid="live-dossier">
  <FactsSection
    {orange}
    {trials}
    {orangeLoading}
    {trialsLoading}
    onRetryOrange={retryOrange}
    onRetryTrials={retryTrials}
  />
  <MarketSection env={scmd} loading={scmdLoading} onRetry={retryScmd} {printing} />
  <ThaiPriceSection ingredient={ingredient} />
  <EgpSection ingredient={ingredient} />
  <CompetitorsSection env={orange} loading={orangeLoading} onRetry={retryOrange} {printing} />
  <PatentsSection env={orange} loading={orangeLoading} onRetry={retryOrange} {printing} />
  <ScientificSection env={trials} loading={trialsLoading} onRetry={retryTrials} {printing} />
  {#if !printing}
    <AssistantPanel dossier={{ ingredient, typed, orange, trials, scmd }} />
  {/if}
  <NextStepsSection />
</div>
