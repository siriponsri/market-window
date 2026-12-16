<script lang="ts">
  import { flushSync } from "svelte";
  import { formatDay } from "../../lib/dates.ts";
  import { drugHash, tr, ui } from "../../lib/state.svelte.ts";
  import type { Key } from "../../lib/i18n.ts";
  import { FIELDS, type Field, type ValueKind, type YearValue } from "../../lib/forecast/contract.ts";
  import { preview, syntheticBundle } from "../../lib/edition/synthetic.svelte.ts";
  import { locSource } from "../../lib/locator/source.svelte.ts";
  import PackForecast from "./PackForecast.svelte";

  // Market view, "demand and share at launch". It renders the commercial forecast record (mw-forecast/0.1.0)
  // of the bound dossier edition (mw-edition/0.1.0): five annual 80% intervals for each of market units,
  // entrant share, entrant units, unit price and gross value. Each value is labelled measured, calibrated,
  // scenario or unavailable. A stale or inconsistent binding withholds every value. No reader is wired
  // yet, so the panel loads the synthetic fixture under a visible notice. Nothing here computes a value.
  let { drugId }: { drugId: string } = $props();

  // Real NHS packs are the default. The synthetic fixture shows only behind this explicit demo toggle.
  let demo = $state(false);

  const bundle = $derived(syntheticBundle());
  const ready = $derived(bundle.ok ? bundle : null);
  const record = $derived(ready ? ready.forecast : null);
  const edition = $derived(ready ? ready.edition : null);
  const bindState = $derived(ready ? ready.binding.state : null);

  const KIND_ICON: Record<ValueKind, string> = { measured: "i-check", calibrated_distribution: "i-model", scenario: "i-flask", unavailable: "i-warn" };
  const KIND_CLASS: Record<ValueKind, string> = { measured: "tag-observed", calibrated_distribution: "tag-model", scenario: "tag-scenario", unavailable: "tag-gap" };
  const kindLabel = (k: ValueKind) => tr(`fcK_${k}` as Key);
  const fieldLabel = (f: Field) => tr(`fcF_${f.name}` as Key);

  const locale = $derived(ui.lang === "th" ? "th-TH-u-nu-latn" : "en-US");
  function fmt(field: Field, v: number): string {
    if (field.name === "entrant_share") return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(v);
    const fraction = field.name === "unit_price" ? 2 : 0;
    return new Intl.NumberFormat(locale, { minimumFractionDigits: fraction, maximumFractionDigits: fraction }).format(v);
  }
  /** Bars share one scale per field: 0 to the largest upper bound that field reports. */
  const scale = (field: Field) => Math.max(...field.values.map((v) => v.high80 ?? 0), 0);
  function bar(field: Field, v: YearValue) {
    const max = scale(field) || 1;
    const lo = ((v.low80 ?? 0) / max) * 100;
    const hi = ((v.high80 ?? 0) / max) * 100;
    return { left: lo, width: Math.max(hi - lo, 0), mid: ((v.median ?? 0) / max) * 100 };
  }
  const horizonText = $derived(record ? (record.validated_horizon_years === 0 ? tr("fcHorizonNone") : tr("fcHorizonYears", { n: record.validated_horizon_years })) : "");
  const day = (iso: string) => formatDay(iso, ui.lang);
  const KEYS: ValueKind[] = ["measured", "calibrated_distribution", "scenario", "unavailable"];
  let open = $state(false);
  let printing = $state(false);
  let prePrintOpen = false;
  function setPrinting(next: boolean) {
    if (printing === next) return;
    printing = next;
    if (next) {
      prePrintOpen = open;
      if (!open) {
        open = true;
        flushSync();
      }
    } else {
      open = prePrintOpen;
      prePrintOpen = false;
    }
  }
  $effect(() => {
    const media = window.matchMedia("print");
    // Reading the already-matching media here keeps the first render complete without calling
    // flushSync from inside the effect.
    if (media.matches) {
      printing = true;
      prePrintOpen = false;
      open = true;
    }
    const before = () => setPrinting(true);
    const after = () => setPrinting(false);
    const change = (e: MediaQueryListEvent) => setPrinting(e.matches);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    media.addEventListener("change", change);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
      media.removeEventListener("change", change);
    };
  });
</script>

<section class="panel fc" aria-labelledby="fc-h" data-testid="fc-panel" data-binding={bindState ?? "error"}>
  <div class="panel-head">
    <h2 id="fc-h">{demo ? tr("fcTitle") : tr("pkTitle")}</h2>
  </div>
  <div class="panel-body fc-body">
    {#snippet notice()}
    <p class="fc-lede">{demo ? tr("fcLede") : tr("pkLede")}</p>
    <p class="asof rp-notice fc-legal" role="note" data-testid="fc-notice">
      <svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>
      <span><b class="fc-legal-label">{tr("legalLabel")}</b> <span>{tr("fcNotice")}</span></span>
    </p>
    {/snippet}

    {#if !demo}
      <PackForecast />
      {@render notice()}
      <!-- Secondary switch, placed after the real-pack finding. -->
      <div class="pk-demo fc-switch">
        <button type="button" class="btn btn-2 btn-sm" aria-pressed={demo} aria-describedby="fc-demo-hint" onclick={() => (demo = !demo)} data-testid="fc-demo-toggle">
          {demo ? tr("pkDemoOff") : tr("pkDemoOn")}
        </button>
        <span class="small" id="fc-demo-hint">{tr("pkDemoHint")}</span>
      </div>
    {:else}
      <!-- The active dataset and its limit, in plain words, next to the first finding and before any diagnostics. -->
      <div class="data-status fc-status" role="note" data-testid="fc-data-status">
        {#if ready && record && edition && edition.synthetic}
          <p class="ds-line"><b class="ds-label">{tr("dsLabel")}</b> <span class="ds-value" data-testid="fc-synthetic-tag">{tr("dsSynthetic")}</span></p>
          <p class="ds-limit" data-testid="fc-synthetic">{tr("fcSyntheticNotice")}</p>
        {:else if ready && record && edition}
          <p class="ds-line"><b class="ds-label">{tr("dsLabel")}</b> <span class="ds-value">{tr("dsFixture")}</span></p>
        {:else}
          <p class="ds-line"><b class="ds-label">{tr("dsLabel")}</b> <span class="ds-value">{tr("dsMissing")}</span></p>
        {/if}
      </div>

    {#if !ready || !record || !edition}
      <div class="state rp-state" role="alert" data-testid="fc-error">
        <h3><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{tr("fcErrorTitle")}</h3>
        {#if bundle.ok === false}<ul class="plainlist">{#each bundle.errors as error}<li><code lang="en">{error}</code></li>{/each}</ul>{/if}
      </div>
    {:else}
      {#if ready.binding.state !== "current"}
        <div class="state rp-state fc-withheld" role="alert" data-testid="fc-withheld">
          <h3><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{tr("fcWithheldTitle")}</h3>
          <p>{tr("fcWithheldBody")}</p>
          <h4>{tr("fcReasonsTitle")}</h4>
          <ul class="plainlist">{#each ready.binding.reasons as reason}<li lang="en">{reason}</li>{/each}</ul>
          {#if edition.synthetic}
            <button type="button" class="btn btn-2 btn-sm" aria-pressed={preview.stale} onclick={() => (preview.stale = !preview.stale)} data-testid="fc-stale-demo">
              {preview.stale ? tr("fcStaleReset") : tr("fcStaleDemo")}
            </button>
          {/if}
        </div>
      {:else}
        {#each FIELDS as name (name)}
          {@const field = record.fields.find((f) => f.name === name)!}
          <section class="fc-field" aria-labelledby="fc-f-{name}" data-testid="fc-field" data-field={name}>
            <h3 id="fc-f-{name}">{fieldLabel(field)}</h3>
            <p class="small" lang={ui.lang}>{tr("fcFieldUnit", { u: field.unit })}</p>
            <ol class="fc-years">
              {#each field.values as v (v.year)}
                {@const b = bar(field, v)}
                <li class="fc-row" data-testid="fc-value" data-kind={v.kind} data-year={v.year}>
                  <div class="fc-row-head">
                    <span class="fc-year">{tr("fcYear", { n: v.year })}</span>
                    <span class="tag {KIND_CLASS[v.kind]}" data-testid="fc-kind"><svg class="icon" aria-hidden="true"><use href="#{KIND_ICON[v.kind]}" /></svg>{kindLabel(v.kind)}</span>
                  </div>
                  {#if v.kind === "unavailable"}
                    <div class="loc-unresolved" data-testid="fc-reason">
                      <b>{tr("fcNoValue")}</b>
                      <span><span class="small">{tr("fcReasonLabel")}:</span> <span lang="en">{v.reason}</span></span>
                    </div>
                  {:else}
                    <div class="fc-vals">
                      <span class="fc-median" data-testid="fc-median">{v.kind === "measured" ? tr("fcPoint", { v: fmt(field, v.median!) }) : tr("fcMedian", { v: fmt(field, v.median!) })}</span>
                      {#if v.kind !== "measured"}<span class="small" data-testid="fc-range">{tr("fcRange", { lo: fmt(field, v.low80!), hi: fmt(field, v.high80!) })}</span>{/if}
                    </div>
                    <div class="fc-bar" class:fc-bar-scenario={v.kind === "scenario"} aria-hidden="true">
                      <span class="fc-range" style="left:{b.left}%;width:{b.width}%"></span>
                      <span class="fc-mid" style="left:{b.mid}%"></span>
                    </div>
                    <p class="small fc-trace" data-testid="fc-trace" lang="en">
                      {#if v.kind === "scenario"}{tr("fcScenarioLine", { id: v.scenario_id ?? "" })}{:else}{tr("fcSourceLine", { s: v.source_id ?? "", r: v.receipt_id ?? "" })}{/if}
                    </p>
                  {/if}
                </li>
              {/each}
            </ol>
          </section>
        {/each}
      {/if}

      {@render notice()}
      <!-- Secondary switch, placed after the first finding. -->
      <div class="pk-demo fc-switch">
        <button type="button" class="btn btn-2 btn-sm" aria-pressed={demo} aria-describedby="fc-demo-hint" onclick={() => (demo = !demo)} data-testid="fc-demo-toggle">
          {demo ? tr("pkDemoOff") : tr("pkDemoOn")}
        </button>
        <span class="small" id="fc-demo-hint">{tr("pkDemoHint")}</span>
      </div>

      <!-- Edition and binding diagnostics, closed by default. The withheld and missing states stay above, outside this disclosure. -->
      <details class="fc-diag" data-testid="fc-diagnostics" bind:open={open}>
        <summary>{tr("fcDiagSummary")}</summary>
        <div class="fc-edition" data-testid="fc-edition">
          <h3>{tr("fcEditionTitle")}</h3>
          <dl class="loc-meta">
            <div><dt>{tr("fcEdition")}</dt><dd lang="en" data-testid="fc-edition-id">{edition.edition_id}</dd></div>
            <div><dt>{tr("fcAsOf")}</dt><dd>{day(edition.as_of)}</dd></div>
            <div><dt>{tr("fcBinding")}</dt><dd data-testid="fc-binding">
              <span class="tag" class:tag-observed={bindState === "current"} class:tag-gap={bindState !== "current"}>
                <svg class="icon" aria-hidden="true"><use href={bindState === "current" ? "#i-check" : "#i-warn"} /></svg>{tr(`fcBind_${bindState}` as Key)}
              </span></dd></div>
            <div><dt>{tr("fcClearance")}</dt><dd data-testid="fc-clearance">{tr("locNo")}</dd></div>
            <div><dt>{tr("fcModel")}</dt><dd lang="en">{edition.model_manifest.id} {edition.model_manifest.version}</dd></div>
          </dl>
          <dl class="loc-meta fc-counts" data-testid="fc-counts">
            <div><dt>{tr("fcCountSources")}</dt><dd>{edition.sources.length}</dd></div>
            <div><dt>{tr("fcCountForecasts")}</dt><dd>{edition.forecasts.length}</dd></div>
            <div><dt>{tr("fcCountScenarios")}</dt><dd>{edition.scenario_ids.length}</dd></div>
            <div><dt>{tr("fcCountSets")}</dt><dd>{edition.locator_sets.length}</dd></div>
            <div><dt>{tr("fcCountUnresolved")}</dt><dd>{edition.unresolved_rows.length}</dd></div>
            <div><dt>{tr("fcCountActions")}</dt><dd>{edition.verifier_actions.length}</dd></div>
          </dl>
          <div class="chips">
            <a class="btn btn-2 btn-sm" href={drugHash(drugId, "locator")} onclick={() => (locSource.which = "synthetic")} data-testid="fc-locator-link">{tr("fcLocatorLink")}</a>
            {#if edition.synthetic && ready.binding.state === "current"}
              <button type="button" class="btn btn-2 btn-sm" aria-pressed={preview.stale} onclick={() => (preview.stale = !preview.stale)} data-testid="fc-stale-demo">
                {preview.stale ? tr("fcStaleReset") : tr("fcStaleDemo")}
              </button>
            {/if}
          </div>
        </div>
      </details>

      {#if ready.binding.state === "current"}
        <div class="fc-how" data-testid="fc-how">
          <h3>{tr("fcHowTitle")}</h3>
          <p class="fc-formula" data-testid="fc-formula">{#each tr("fcHowFormula").split(/ (?=[×=] )/) as term, i}{#if i > 0}{" "}{/if}<span class="fc-formula-term">{term}</span>{/each}</p>
          <p>{tr("fcHowBody")}</p>
          <p class="small">{tr("fcHowNote")}</p>
        </div>

        <div class="fc-basis">
          <h3>{tr("fcBasisTitle")}</h3>
          <dl class="loc-meta" data-testid="fc-basis">
            <div><dt>{tr("fcIssue")}</dt><dd>{day(record.issue_date)}</dd></div>
            <div><dt>{tr("fcPlanned")}</dt><dd lang="en">{record.launch.planned_period}</dd></div>
            <div><dt>{tr("fcModelled")}</dt><dd lang="en" data-testid="fc-modelled">{record.launch.modelled_period}</dd></div>
            <div><dt>{tr("fcObserved")}</dt><dd data-testid="fc-observed">{record.launch.observed_entry_date ? day(record.launch.observed_entry_date) : tr("fcNotObserved")}</dd></div>
            <div><dt>{tr("fcChannel")}</dt><dd lang="en">{record.channel}</dd></div>
            <div><dt>{tr("fcUnit")}</dt><dd lang="en">{record.unit}</dd></div>
            <div><dt>{tr("fcPriceBasis")}</dt><dd lang="en">{record.price_basis}</dd></div>
            <div><dt>{tr("fcCurrency")}</dt><dd lang="en">{record.currency}, {record.price_vintage}</dd></div>
            <div><dt>{tr("fcSupplier")}</dt><dd lang="en">{record.supplier_definition}</dd></div>
            <div><dt>{tr("fcHorizon")}</dt><dd data-testid="fc-horizon">{horizonText}</dd></div>
            <div><dt>{tr("fcBaselines")}</dt><dd lang="en">{record.baseline_ids.join(", ")}</dd></div>
          </dl>
        </div>

        <div class="fc-key" data-testid="fc-key">
          <h3>{tr("fcKeyTitle")}</h3>
          <ul class="plainlist fc-key-list">
            {#each KEYS as k}
              <li><span class="tag {KIND_CLASS[k]}"><svg class="icon" aria-hidden="true"><use href="#{KIND_ICON[k]}" /></svg>{kindLabel(k)}</span> <span class="small">{tr(`fcD_${k}` as Key)}</span></li>
            {/each}
          </ul>
          <p class="small">{tr("fcHorizonNote")}</p>
        </div>

        <div class="fc-sc">
          <h3>{tr("fcScenariosTitle")}</h3>
          <ul class="plainlist" data-testid="fc-scenarios">
            {#each record.scenarios as s (s.id)}
              <li class="fc-sc-item">
                <b lang="en">{s.id}: {s.label}</b>
                <dl class="loc-meta">{#each s.assumptions as a}<div><dt lang="en">{a.key}</dt><dd lang="en">{a.value}</dd></div>{/each}</dl>
              </li>
            {/each}
          </ul>
          <h3>{tr("fcSourcesTitle")}</h3>
          <ul class="plainlist" data-testid="fc-sources">
            {#each record.sources as s (s.id)}<li lang="en">{s.id}: {s.label}, receipt {s.receipt_id}, {tr("fcRetrieved", { d: s.retrieved_on })}</li>{/each}
          </ul>
        </div>

        <div class="fc-actions">
          <h3>{tr("fcActionsTitle")}</h3>
          <ul class="plainlist" data-testid="fc-actions">
            {#each edition.verifier_actions as a (a.id)}
              <li><span class="tag" class:tag-gap={a.status === "open"} class:tag-observed={a.status === "done"}>{a.status === "open" ? tr("fcActionOpen") : tr("fcActionDone")}</span> <span lang="en">{a.text}</span> <span class="small">({a.owner ?? tr("fcOwnerNone")})</span></li>
            {/each}
          </ul>
        </div>
      {/if}
    {/if}
    {/if}
  </div>
</section>

<style>
  /* One plainly labelled legal notice. */
  .fc-legal {
    font-size: var(--t-md);
    line-height: 1.5;
  }
  .fc-legal-label {
    font-weight: 700;
  }

  /* One distinct data-status line for the active dataset and its limit. */
  .data-status {
    margin: 0 0 var(--s4);
    padding: var(--s3) 0;
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    color: var(--ink);
    font-size: var(--t-md);
    line-height: 1.5;
  }
  .data-status p {
    margin: 0;
  }
  .data-status p + p {
    margin-top: var(--s1);
  }
  .ds-label {
    font-weight: 700;
    color: var(--ink);
  }
  .ds-value {
    color: var(--ink);
    font-weight: 600;
  }
  .ds-limit {
    color: var(--ink-2);
  }

  /* Secondary synthetic switch, placed after the finding. */
  .fc-switch {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s2) var(--s4);
    margin: var(--s5) 0 0;
    padding-top: var(--s4);
    border-top: 1px solid var(--line);
  }
  .fc-switch .small {
    margin: 0;
    color: var(--muted);
    font-size: var(--t-md);
    line-height: 1.5;
  }

  /* Edition and binding diagnostics, closed by default. */
  .fc-diag {
    margin: var(--s5) 0 0;
    padding-top: var(--s2);
    border-top: 1px solid var(--line);
  }
  .fc-diag > summary {
    padding: var(--s2) 0;
    color: var(--ink);
    font-size: var(--t-md);
    font-weight: 600;
    line-height: 1.5;
    cursor: pointer;
  }
  .fc-diag > summary:hover {
    color: var(--link);
  }
  .fc-diag[open] > summary {
    margin-bottom: var(--s3);
  }

  /* Minimum 16 px for findings, warnings, actions and substantive detail. */
  .fc-body .small,
  .fc-body .tag,
  .fc-body .btn {
    font-size: var(--t-md);
  }
</style>
