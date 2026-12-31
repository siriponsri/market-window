<script lang="ts">
  import { tick } from "svelte";
  import type { Backend, DossierView } from "../lib/backend.ts";
  import { nameOf } from "../lib/label.ts";
  import { formatDay } from "../lib/dates.ts";
  import { armOverviewFocus, drugHash, liveHash, moduleShown, openCite, papersHash, setTarget, tr, ui } from "../lib/state.svelte.ts";
  import LaunchWindow from "./LaunchWindow.svelte";
  import Facts from "./Facts.svelte";
  import PageHeader from "./PageHeader.svelte";
  import Documents from "./Documents.svelte";

  let { backend, id, target }: { backend: Backend; id: string; target: string } = $props();

  type Load = { status: "loading" } | { status: "ready"; view: DossierView } | { status: "missing" } | { status: "error"; message: string };
  type OverviewReturn = { id: string; target: string; open: string[]; scrollY: number; opener: string };
  let loadState = $state<Load>({ status: "loading" });
  let seq = 0;
  let overviewEl = $state<HTMLDivElement>();

  const PRINT_DETAIL_IDS = ["forecast-details", "case-details", "timeline"] as const;
  type PrintDetail = { el: HTMLDetailsElement; open: boolean };
  let printDetails: PrintDetail[] | null = null;

  function openPrintDetails(): void {
    const root = overviewEl;
    if (printDetails || !root) return;
    const all = [...root.querySelectorAll<HTMLDetailsElement>("details")];
    printDetails = all.map((el) => ({ el, open: el.open }));
    for (const testid of PRINT_DETAIL_IDS) {
      const details = root.querySelector<HTMLDetailsElement>(`details[data-testid="${testid}"]`);
      if (details) details.open = true;
    }
  }

  function restorePrintDetails(): void {
    const snapshot = printDetails;
    if (!snapshot) return;
    printDetails = null;
    for (const { el, open } of snapshot) {
      if (el.isConnected) el.open = open;
    }
  }

  // A derived value only changes when the ID does, so typing a target never reloads the dossier.
  const wanted = $derived(id);

  async function restoreOverview(drugId: string, isCurrent: () => boolean): Promise<void> {
    await tick();
    if (!isCurrent()) return;
    const saved = history.state?.ovReturn as OverviewReturn | undefined;
    if (!saved || saved.id !== drugId) return;
    const root = overviewEl;
    if (!root) return;
    const open = new Set(Array.isArray(saved.open) ? saved.open : []);
    for (const details of root.querySelectorAll<HTMLDetailsElement>("details[data-testid]")) {
      const testid = details.dataset.testid;
      details.open = testid ? open.has(testid) : false;
    }
    window.scrollTo({ top: saved.scrollY, behavior: "instant" });
    const opener = [...root.querySelectorAll<HTMLElement>("a[data-testid]")].find(
      (link) => link.dataset.testid === saved.opener,
    );
    opener?.focus({ preventScroll: true });
  }

  function rememberReturn(event: MouseEvent, opener: string, module: "market" | "patent" | "fto"): void {
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const root = overviewEl;
    if (!root) return;
    const open = [...root.querySelectorAll<HTMLDetailsElement>("details[data-testid]")]
      .filter((details) => details.open)
      .map((details) => details.dataset.testid)
      .filter((value): value is string => Boolean(value));
    const ovReturn: OverviewReturn = { id, target, open, scrollY: window.scrollY, opener };
    history.replaceState({ ...history.state, ovReturn }, "", location.href);
    armOverviewFocus(id, module);
  }

  // Paper print reveals the Overview evidence disclosures and restores the reader's state afterwards.
  $effect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("print");
    const onBeforePrint = () => openPrintDetails();
    const onAfterPrint = () => restorePrintDetails();
    const onMediaChange = (event: MediaQueryListEvent) => {
      if (event.matches) openPrintDetails();
      else restorePrintDetails();
    };
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    media.addEventListener("change", onMediaChange);
    if (media.matches) openPrintDetails();
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
      media.removeEventListener("change", onMediaChange);
      restorePrintDetails();
    };
  });

  $effect(() => {
    const mine = ++seq;
    let alive = true;
    const drugId = wanted;
    loadState = { status: "loading" };
    backend
      .dossier(drugId)
      .then((view) => {
        if (!alive || mine !== seq) return;
        loadState = view ? { status: "ready", view } : { status: "missing" };
        if (view) void restoreOverview(drugId, () => alive && mine === seq);
      })
      .catch((error) => {
        if (!alive || mine !== seq) return;
        loadState = { status: "error", message: error instanceof Error ? error.message : String(error) };
      });
    return () => {
      alive = false;
    };
  });

  $effect(() => {
    document.title = loadState.status === "ready" ? `${nameOf(loadState.view.drug)} | Market Window` : "Market Window";
    return () => {
      document.title = "Market Window";
    };
  });

  const EVIDENCE_LINKS = [
    { module: "market", en: "Market evidence", th: "หลักฐานตลาด" },
    { module: "patent", en: "Patent records", th: "ข้อมูลสิทธิบัตร" },
    { module: "fto", en: "Launch rights checklist", th: "รายการตรวจสอบสิทธิ์ก่อนวางตลาด" },
  ] as const;
  const evidenceLinks = $derived(EVIDENCE_LINKS.filter(({ module }) => moduleShown(id, module)));

  // Same rounding as the Facts rows, so the two presentations cannot disagree.
  const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

  // D119 T2 next action: the fallback button renders only while the native date input ends
  // below the footer top at the current viewport. Measured with getBoundingClientRect on mount
  // of the ready view and on every window resize, as the card requires. Clicking is an in-page
  // action: it moves focus to the input, which scrolls it into view (preventScroll stays false).
  let ctaVisible = $state(false);

  function measureTargetCta(): void {
    const input = overviewEl?.querySelector<HTMLInputElement>('input[data-testid="target-input"]');
    const footer = document.querySelector<HTMLElement>("footer.legal");
    ctaVisible = Boolean(input && footer && input.getBoundingClientRect().bottom > footer.getBoundingClientRect().top);
  }

  function focusTargetInput(): void {
    overviewEl?.querySelector<HTMLInputElement>('input[data-testid="target-input"]')?.focus({ preventScroll: false });
  }

  $effect(() => {
    if (loadState.status !== "ready") return;
    ui.lang;
    let raf = 0;
    const measure = () => {
      raf = 0;
      measureTargetCta();
    };
    // Measure after the view has mounted and laid out (fonts and images may still move the
    // input, so the resize listener keeps the state honest afterwards).
    raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
    };
  });
</script>

{#if loadState.status === "loading"}
  <div class="state" role="status"><h2>{tr("loading")}</h2></div>
{:else if loadState.status === "missing"}
  <div class="state"><h1>{tr("unknownDrug")}</h1><a class="btn btn-2" href="#/">{tr("backToSearch")}</a></div>
{:else if loadState.status === "error"}
  <div class="state" role="alert"><h2>{tr("packError")}</h2><p><code>{loadState.message}</code></p></div>
{:else}
  {@const view = loadState.view}
  {@const label = nameOf(view.drug)}
  {@const nameCite = view.citations.find((c) => c.n === view.drug.name_cite)}
  {@const lastHorizon = view.horizons[1]}
  {@const hasLive = view.release.kind === "track_a" && Boolean(view.drug.display_name)}
  <div class="dossier-overview" bind:this={overviewEl}>
    <PageHeader title={label} titleLang="en">
      {#snippet pretitle()}
        <nav class="crumb" aria-label={tr("crumbLabel")}>
          <a href="#/">{tr("navDossiers")}</a><span aria-hidden="true">/</span><span>{tr("railCase")}</span>
        </nav>
      {/snippet}
      {#snippet meta()}
        <p class="meta" data-testid="data-status">
          <span>{view.release.kind === "track_a" ? tr("chipTrackA") : tr("chipFixture")}</span>
          <span>{tr("metaMarketValue")}</span>
          <span>{ui.lang === "th" ? "วันตัดข้อมูลพยากรณ์" : "Forecast cutoff"} <time datetime={view.window.cutoff}>{formatDay(view.window.cutoff, ui.lang)}</time></span>
        </p>
      {/snippet}
    </PageHeader>
    {#if view.release.kind === "track_a"}<Documents items={[{ kind: "dossier", subject: view.drug.drug_id }, { kind: "fto", subject: view.drug.drug_id }]} />{/if}
    {#if evidenceLinks.length || hasLive || view.release.kind === "track_a"}
      <details class="overview-guide" data-testid="overview-guide" open>
        <summary>{ui.lang === "th" ? "ควรเริ่มดูตรงไหน?" : "Where should I start?"}</summary>
        <ul>
          {#each evidenceLinks as { module, en, th } (module)}
            <li><a
              href={drugHash(id, module, target)}
              data-testid={`ov-link-${module}`}
              onclick={(event) => rememberReturn(event, `ov-link-${module}`, module)}>{ui.lang === "th" ? th : en}</a></li>
          {/each}
          {#if hasLive}
            <li><a href={liveHash(view.drug.display_name)} data-testid="ov-link-live">{ui.lang === "th" ? "รายการผลิตภัณฑ์" : "Product listings"}</a></li>
          {/if}
          {#if view.release.kind === "track_a"}
            <li><a href={papersHash()}>{ui.lang === "th" ? "เอกสารงาน" : "Working documents"}</a></li>
          {/if}
        </ul>
        <p>{ui.lang === "th"
          ? "รายการผลิตภัณฑ์ช่วยค้นหลักฐานเพิ่มเติม ส่วนการยืนยันสิทธิ์วางตลาดต้องตรวจสอบแยกต่างหาก"
          : "Use product listings to find further evidence. Confirming launch rights requires a separate review."}</p>
      </details>
    {/if}
    <div class="printonly print-record-head">
      <b>{tr("printRecordTitle")}</b>
      <span>{tr("printRecordDate", { date: formatDay(view.window.cutoff, ui.lang) })}</span>
    </div>

    <!-- Overview retry layout: the decision finding and scope come first, the date action sits
         beside them at desktop widths (.ov-cols), and the explanatory lead and timeline follow
         below the action in reading order on mobile. -->
    <div class="ov-cols">
      <section class="panel" aria-labelledby="d-h" data-testid="decision">
        <div class="panel-head">
          <h2 id="d-h">
            {lastHorizon.budget === "inside" ? tr("budgetInside") : lastHorizon.budget === "boundary" ? tr("budgetBoundary") : tr("budgetOutside")}
          </h2>
        </div>
        <div class="panel-body">
          <p data-testid="decision-finding">
            {tr("decisionFindingLabel")}
            <b>{percent(lastHorizon.m3.calibrated)}</b>
          </p>
          <p class="scope">{tr("decisionScope")}</p>
          <p class="small rank-budget" data-testid="decision-rank">
            {tr("rankBudgetLine", { r: lastHorizon.rank, n: lastHorizon.roster_size, c: lastHorizon.capacity })}
          </p>
          <p class="small" data-testid="decision-limit">{#if ui.lang === "th"}{tr("decisionLimit").split("ตรวจสอบ")[0]}<span class="keep-word">ตรวจสอบ</span>{tr("decisionLimit").split("ตรวจสอบ")[1]}{:else}{tr("decisionLimit")}{/if}</p>
          {#if ctaVisible}
            <button
              type="button"
              class="btn btn-2 btn-sm target-cta"
              data-testid="target-cta"
              onclick={focusTargetInput}>{tr("setTargetCta")}</button>
          {/if}
          <p class="small">
            {tr("decisionSources")}
            {#each view.horizons as h (h.months)}
              <button
                type="button"
                class="cite"
                aria-expanded={ui.drawer?.n === h.cite}
                aria-label={tr("citeLabel", { n: h.cite })}
                onclick={(e) => openCite(view.citations.find((c) => c.n === h.cite)!, e.currentTarget)}>[{h.cite}]</button>
            {/each}
          </p>
        </div>
      </section>

      <LaunchWindow {view} {target} onTarget={setTarget} />
    </div>
    <Facts {view} />

    <details class="more" data-testid="case-details">
      <summary>{tr("caseDetailsTitle")}</summary>
      <dl class="facts">
        <div class="row">
          <dt>{tr("metaOrigin")}</dt>
          <dd>{formatDay(view.window.cutoff, ui.lang)}</dd>
        </div>
        <div class="row">
          <dt>{tr("metaRelease")}</dt>
          <dd lang="en">{view.release.release_id} {view.release.release_version}</dd>
        </div>
        <div class="row">
          <dt>{tr("metaUnii")}</dt>
          <dd data-testid="unii">{view.drug.active_moiety_unii.join(", ") || tr("metaNone")}</dd>
        </div>
        <div class="row">
          <dt>{tr("metaNda")}</dt>
          <dd lang="en">{view.drug.nda_ids.join(", ") || tr("metaNone")}</dd>
        </div>
        {#if view.drug.aliases?.length}
          <div class="row" data-testid="aliases">
            <dt>{tr("alsoKnown")}</dt>
            <dd>
              <span lang="en">{view.drug.aliases.join(", ")}</span>{#if view.drug.alias_total > view.drug.aliases.length}, {tr("aliasMore", { n: view.drug.alias_total - view.drug.aliases.length })}{/if}
              {#if nameCite}
                <button
                  type="button"
                  class="cite"
                  aria-expanded={ui.drawer?.n === nameCite.n}
                  aria-label={tr("nameCiteLabel", { n: nameCite.n })}
                  onclick={(e) => openCite(nameCite, e.currentTarget)}>[{nameCite.n}]</button>
              {/if}
            </dd>
          </div>
        {:else if nameCite}
          <div class="row">
            <dt>{tr("nameSource")}</dt>
            <dd>
              <button
                type="button"
                class="cite"
                aria-expanded={ui.drawer?.n === nameCite.n}
                aria-label={tr("nameCiteLabel", { n: nameCite.n })}
                onclick={(e) => openCite(nameCite, e.currentTarget)}>[{nameCite.n}]</button>
            </dd>
          </div>
        {/if}
      </dl>
    </details>
  </div>
{/if}

<style>
  .rank-budget { text-wrap: balance; }
  @media screen {
    [data-testid="aliases"] dd { min-width: 0; overflow-wrap: anywhere; }
  }
  .overview-guide {
    margin-block: var(--s4);
    border-block: 1px solid var(--line);
    color: var(--ink);
  }
  .overview-guide summary {
    padding-block: 0.75rem;
    cursor: pointer;
    font-weight: 600;
  }
  .overview-guide ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1.5rem;
    padding: 0;
    margin: 0;
    list-style: none;
  }
  .overview-guide a {
    display: inline-block;
    padding-block: 0.625rem;
    color: var(--link);
    text-decoration: underline;
    text-underline-offset: 0.18em;
  }
  .overview-guide p {
    margin-block: 0.5rem 0.875rem;
    max-inline-size: 65ch;
    text-wrap: pretty;
  }
  .overview-guide :is(summary, a):focus-visible {
    outline: 2px solid var(--link);
    outline-offset: 3px;
  }
  @media print {
    .overview-guide { display: none; }
  }
</style>
