<script lang="ts">
  import { formatDay } from "../../lib/dates.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";
  import type { Key } from "../../lib/i18n.ts";
  import { PACK_ZONES, listPackIssues, listPacks, loadPack, type FanMonth, type ForecastPack } from "../../lib/forecast/packs/index.ts";

  // Monthly fan chart for one NHS SCMD forecast pack. Nothing here computes a forecast: the chart draws what the
  // typed reader returns. Months 1 to 12 are the only tested zone. Later bands are assumption ranges and are drawn
  // in a different style, with words, so they are never read as calibrated intervals. The packs carry no monthly
  // history series, so the only history shown is the trailing 12 month total that the pack records.
  const packs = listPacks();
  const issues = listPackIssues();
  const GROUPS = ["high-volume", "intermittent", "declining"] as const;
  const groupKey = (g: (typeof GROUPS)[number]) => `pkGroup_${g.replace("-", "_")}` as Key;

  // Open on a high-volume medicine whose series is regular, not on whichever pack is listed first.
  const DEFAULT_ID = "scmd-42109611000001109-428673006";
  let selectedId = $state(packs.find((p) => p.id === DEFAULT_ID)?.id ?? packs[0]?.id ?? "");
  const loaded = $derived.by((): { ok: true; pack: ForecastPack } | { ok: false; error: string } => {
    try {
      return { ok: true, pack: loadPack(selectedId) };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  });
  const summary = $derived(packs.find((p) => p.id === selectedId));

  const locale = $derived(ui.lang === "th" ? "th-TH-u-nu-latn" : "en-US");
  const num = (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(v);
  const compact = (v: number) => new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(v);
  const pct = (v: number) => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(v);
  const day = (iso: string) => formatDay(iso, ui.lang);

  function parts(ym: string) {
    return { y: Number(ym.slice(0, 4)), m: Number(ym.slice(5, 7)) };
  }
  function monthLabel(ym: string, withYear = true): string {
    const { y, m } = parts(ym);
    const d = new Date(Date.UTC(y, m - 1, 1));
    const cal = ui.lang === "th" ? "th-TH-u-ca-buddhist-nu-latn" : "en-US";
    return new Intl.DateTimeFormat(cal, { month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" }).format(d);
  }
  const addMonths = (ym: string, n: number) => {
    const { y, m } = parts(ym);
    const t = y * 12 + (m - 1) + n;
    return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
  };
  const yearLabel = (y: number) => (ui.lang === "th" ? y + 543 : y);

  // M3: every disclosure opens for print and restores afterwards, with the same beforeprint and
  // afterprint pattern the Market page uses. A matchMedia("print") listener covers emulated print
  // media in tests. Each <details> binds open to this flag, so print shows the full content and
  // afterwards every disclosure returns to its default closed state.
  let printing = $state(false);
  $effect(() => {
    const on = () => { printing = true; };
    const off = () => { printing = false; };
    const mqChange = (e: MediaQueryListEvent) => { printing = e.matches; };
    window.addEventListener("beforeprint", on);
    window.addEventListener("afterprint", off);
    const mq = typeof matchMedia === "function" ? matchMedia("print") : null;
    mq?.addEventListener("change", mqChange);
    return () => {
      window.removeEventListener("beforeprint", on);
      window.removeEventListener("afterprint", off);
      mq?.removeEventListener("change", mqChange);
    };
  });

  // ---- chart geometry. The svg is drawn at its real pixel width so axis text stays at 13px. ----
  let width = $state(0);
  const W = $derived(width > 0 ? width : 640);
  const narrow = $derived(W < 600);
  const H = $derived(narrow ? 250 : 300);
  const ML = 56;
  const MR = 8;
  const MT = 12;
  const MB = 28;
  const N = PACK_ZONES.scenario.end;
  const pw = $derived(W - ML - MR);
  const ph = $derived(H - MT - MB);
  const x = (h: number) => ML + ((h - 0.5) / N) * pw;
  const edge = (h: number) => ML + (h / N) * pw;

  const trailingAvg = $derived(loaded.ok ? loaded.pack.fan.persistence.trailing_12_total / 12 : 0);
  /** Every plotted value: calibrated bounds, assumption ranges, medians and the trailing mean line. */
  const extent = $derived.by(() => {
    let lo = trailingAvg;
    let hi = trailingAvg;
    if (loaded.ok) {
      for (const p of loaded.pack.fan.monthly) {
        const [a, b] = p.zone === "calibrated" ? p.intervals["95"] : p.assumption_range;
        lo = Math.min(lo, a, p.median);
        hi = Math.max(hi, b, p.median);
      }
    }
    return { lo, hi };
  });
  /** Axis from the lowest plotted value to the highest, each padded by 5% of the span, snapped outward to a tick step
   *  of 1, 2 or 5 times a power of ten. The axis starts at zero only when the padded data reaches it. */
  const axis = $derived.by(() => {
    const { lo, hi } = extent;
    const span = hi - lo || Math.max(hi, 1) * 0.1;
    const padLo = lo - span * 0.05;
    const padHi = hi + span * 0.05;
    const raw = (padHi - Math.max(padLo, 0)) / 4;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((k) => k * mag).find((v) => v >= raw) ?? raw;
    const min = padLo <= 0 ? 0 : Math.floor(padLo / step) * step;
    const max = Math.ceil(padHi / step) * step;
    const out: number[] = [];
    for (let v = min; v <= max + step / 1000; v += step) out.push(Math.round(v / step) * step);
    return { min, max, ticks: out };
  });
  const ticks = $derived(axis.ticks);
  const y = (v: number) => MT + ph - ((v - axis.min) / (axis.max - axis.min)) * ph;

  const monthly = $derived(loaded.ok ? loaded.pack.fan.monthly : ([] as FanMonth[]));
  const zoneOf = (z: FanMonth["zone"]) => monthly.filter((p) => p.zone === z);
  function band(points: FanMonth[], lo: (p: FanMonth) => number, hi: (p: FanMonth) => number): string {
    if (points.length === 0) return "";
    const up = points.map((p) => `${x(p.horizon).toFixed(1)},${y(hi(p)).toFixed(1)}`);
    const down = [...points].reverse().map((p) => `${x(p.horizon).toFixed(1)},${y(lo(p)).toFixed(1)}`);
    return `M${up.join("L")}L${down.join("L")}Z`;
  }
  const line = (points: FanMonth[]) => points.map((p, i) => `${i ? "L" : "M"}${x(p.horizon).toFixed(1)},${y(p.median).toFixed(1)}`).join("");
  const cal = $derived(zoneOf("calibrated"));
  const ind = $derived(zoneOf("indicative"));
  const scn = $derived(zoneOf("scenario"));
  const interval = (p: FanMonth, k: "50" | "80" | "95") => (p.zone === "calibrated" ? p.intervals[k] : [p.median, p.median]);
  const bandCal = (k: "50" | "80" | "95") => band(cal, (p) => interval(p, k)[0], (p) => interval(p, k)[1]);
  const assumed = (p: FanMonth) => (p.zone === "calibrated" ? [p.median, p.median] : p.assumption_range);
  const bandInd = $derived(band(ind, (p) => assumed(p)[0], (p) => assumed(p)[1]));
  const bandScn = $derived(band(scn, (p) => assumed(p)[0], (p) => assumed(p)[1]));
  const lineCal = $derived(line(cal));
  const lineInd = $derived(line([...cal.slice(-1), ...ind]));
  const lineScn = $derived(line([...ind.slice(-1), ...scn]));

  const elapsed = $derived(monthly.filter((p) => p.timing === "elapsed"));
  const underway = $derived(monthly.find((p) => p.timing === "underway"));

  // x axis: every January, and every July when there is room. A label that would cross the right edge is
  // right aligned to the plot edge.
  const xTicks = $derived.by(() => {
    const out: { h: number; label: string; anchor: "middle" | "end"; at: number }[] = [];
    for (const p of monthly) {
      const m = parts(p.month).m;
      if (m !== 1 && !(m === 7 && !narrow)) continue;
      const late = x(p.horizon) + 34 > W - MR;
      out.push({ h: p.horizon, label: monthLabel(p.month), anchor: late ? "end" : "middle", at: late ? W - MR : x(p.horizon) });
    }
    return out;
  });

  const chartLabel = $derived(
    loaded.ok
      ? tr("pkChartLabel", {
          n: loaded.pack.fan.series.vmp_name,
          m1: monthLabel(monthly[0].month),
          v1: num(monthly[0].median),
          v12: num(monthly[PACK_ZONES.calibrated.end - 1].median),
        })
      : "",
  );
  const lastAccessed = $derived(loaded.ok ? loaded.pack.fan.provenance.files.map((f) => f.retrieved_on).sort().at(-1) ?? "" : "");

  /** The English word "Scenario" does not fit in six months of a phone-width plot, so the strip shows the month range there. */
  const zoneStrip = (z: FanMonth["zone"]) => (narrow && ui.lang === "en" && z === "scenario" ? `${PACK_ZONES.scenario.start}–${PACK_ZONES.scenario.end}` : zoneName(z));
  const zoneName = (z: FanMonth["zone"]) => tr(`pkZone_${z}` as Key);
  const timingName = (t: FanMonth["timing"]) => (t === "elapsed" ? tr("pkElapsedMonth") : t === "underway" ? tr("pkUnderwayMonth") : tr("pkAhead"));
  const rangeText = (p: FanMonth) =>
    p.zone === "calibrated"
      ? `${tr("pkRange95")} ${num(p.intervals["95"][0])}–${num(p.intervals["95"][1])}`
      : `${tr("pkRangeAssume")} ${num(p.assumption_range[0])}–${num(p.assumption_range[1])}`;

  const MODELS = [
    { id: "chronos", name: "pkModelChronos" },
    { id: "ets", name: "pkModelEts" },
  ] as const;
</script>

<div class="pk" data-testid="pk-root">
  {#snippet picker()}
  {#if packs.length > 0}
    <div class="pk-pick">
      <label for="pk-select">{tr("pkPickerLabel")}</label>
      <select id="pk-select" bind:value={selectedId} data-testid="pk-select">
        {#each GROUPS as g (g)}
          <optgroup label={tr(groupKey(g))}>
            {#each packs.filter((p) => p.selectionGroup === g) as p (p.id)}
              <option value={p.id}>{p.vmpName} ({p.unit})</option>
            {/each}
          </optgroup>
        {/each}
      </select>
    </div>
  {/if}
  {/snippet}

  {#if packs.length === 0}
    <div class="state rp-state" role="alert" data-testid="pk-none">
      <h3><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{tr("pkNoPacks")}</h3>
    </div>
  {/if}

  {#if !loaded.ok}
    <div class="state rp-state" role="alert" data-testid="pk-error">
      <h3><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{tr("pkLoadError")}</h3>
      <p lang="en">{loaded.error}</p>
    </div>
    {@render picker()}
  {:else if summary}
    {@const fan = loaded.pack.fan}
    {@const pers = fan.persistence}
    <!-- One distinct data-status line: the active NHS pack and its limit, next to the first finding. -->
    <div class="data-status pk-status" role="note" data-testid="pk-data-status">
      <p class="ds-line">
        <b class="ds-label">{tr("dsLabel")}</b>
        <span class="ds-value">{tr("dsNhsReal", { name: fan.series.vmp_name, u: summary.unit })}</span>
      </p>
      <p class="ds-limit">
        <b class="ds-limit-label">{tr("dsLimitLabel")}</b>
        <span data-testid="pk-notthai"><b>{tr("pkNotThai")}</b>. {tr("pkNotThaiBody")}</span>
      </p>
      {#if summary.selectionGroup === "intermittent"}
        <p class="ds-limit" data-testid="pk-intermittent">{tr("pkIntermittent")}</p>
      {/if}
    </div>

    <p>{ui.lang === "th" ? "ข้อมูล NHS England ไม่ได้วัดความต้องการในประเทศไทย" : "NHS England data do not measure demand in Thailand."}</p>
    <figure class="pk-fig" data-testid="pk-chart">
      <figcaption>
        <h3>{tr("pkChartTitle")}</h3>
        <p class="small">{tr("pkAxisUnit", { u: summary.unit })}</p>
        {#if axis.min > 0}<p class="small pk-axisnote" data-testid="pk-axisnote"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{tr("pkAxisNoZero", { v: compact(axis.min) })}</p>{/if}
      </figcaption>

      <!-- The three zones, named in words above the plot. Grid columns follow the month counts. -->
      <div class="pk-zones" style="margin-left:{ML}px;margin-right:{MR}px" data-testid="pk-zones">
        {#each ["calibrated", "indicative", "scenario"] as z (z)}
          <span class="pk-zone pk-zone-{z}" style="flex:{PACK_ZONES[z as keyof typeof PACK_ZONES].end - PACK_ZONES[z as keyof typeof PACK_ZONES].start + 1}" data-zone={z}>{zoneStrip(z as FanMonth["zone"])}</span>
        {/each}
      </div>

      <div class="pk-plot" bind:clientWidth={width}>
        <svg {width} height={H} viewBox="0 0 {W} {H}" role="img" aria-label={chartLabel} data-testid="pk-svg">
          <defs>
            <pattern id="pk-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" class="pk-hatch-bg" />
              <line x1="0" y1="0" x2="0" y2="6" class="pk-hatch-line" />
            </pattern>
          </defs>
          {#each ticks as t (t)}
            <line x1={ML} x2={W - MR} y1={y(t)} y2={y(t)} class="pk-grid" />
            <text x={ML - 6} y={y(t) + 4} text-anchor="end" class="pk-axis">{compact(t)}</text>
          {/each}

          {#if elapsed.length > 0}
            <rect x={ML} y={MT} width={edge(elapsed.length) - ML} height={ph} class="pk-elapsed" data-testid="pk-elapsed" />
          {/if}
          {#if underway}
            <rect x={edge(underway.horizon - 1)} y={MT} width={pw / N} height={ph} class="pk-underway" data-testid="pk-underway" />
          {/if}

          <line x1={edge(PACK_ZONES.calibrated.end)} x2={edge(PACK_ZONES.calibrated.end)} y1={MT} y2={MT + ph} class="pk-divider" />
          <line x1={edge(PACK_ZONES.indicative.end)} x2={edge(PACK_ZONES.indicative.end)} y1={MT} y2={MT + ph} class="pk-divider" />

          <path d={bandScn} class="pk-assume-scenario" data-testid="pk-band-scenario" />
          <path d={bandInd} class="pk-assume-indicative" data-testid="pk-band-indicative" />
          <path d={bandCal("95")} class="pk-b95" data-testid="pk-band-95" />
          <path d={bandCal("80")} class="pk-b80" data-testid="pk-band-80" />
          <path d={bandCal("50")} class="pk-b50" data-testid="pk-band-50" />

          <line x1={ML} x2={W - MR} y1={y(trailingAvg)} y2={y(trailingAvg)} class="pk-trailing" data-testid="pk-trailing" />

          <path d={lineScn} class="pk-med pk-med-scenario" />
          <path d={lineInd} class="pk-med pk-med-indicative" />
          <path d={lineCal} class="pk-med pk-med-calibrated" />
          {#each monthly.filter((p) => p.timing !== "prospective") as p (p.horizon)}
            <circle cx={x(p.horizon)} cy={y(p.median)} r={p.timing === "underway" ? 4 : 3} class={p.timing === "underway" ? "pk-dot-underway" : "pk-dot-elapsed"} />
          {/each}

          <line x1={ML} x2={W - MR} y1={MT + ph} y2={MT + ph} class="pk-baseline" />
          {#each xTicks as t (t.h)}
            <line x1={x(t.h)} x2={x(t.h)} y1={MT + ph} y2={MT + ph + 4} class="pk-baseline" />
            <text x={t.at} y={H - 8} text-anchor={t.anchor} class="pk-axis">{t.label}</text>
          {/each}
        </svg>
      </div>

      <!-- M3: the key keeps the swatches and names visible; the zone definitions and the elapsed and
           underway month note moved into the closed scenario notes disclosure below the figure. -->
      <ul class="plainlist pk-key" data-testid="pk-key">
        <li><span class="pk-sw pk-sw-med" aria-hidden="true"></span>{tr("pkKeyMedian")}</li>
        <li><span class="pk-sw pk-sw-cal" aria-hidden="true"></span>{tr("pkKeyBands")}</li>
        <li><span class="pk-sw pk-sw-ind" aria-hidden="true"></span><b>{zoneName("indicative")}</b></li>
        <li><span class="pk-sw pk-sw-scn" aria-hidden="true"></span><b>{zoneName("scenario")}</b></li>
        <li><span class="pk-sw pk-sw-cal" aria-hidden="true"></span><b>{zoneName("calibrated")}</b></li>
        <li><span class="pk-sw pk-sw-el" aria-hidden="true"></span>{tr("pkKeyElapsed")}</li>
        <li><span class="pk-sw pk-sw-tr" aria-hidden="true"></span>{tr("pkKeyTrailing", { v: num(trailingAvg) })}</li>
      </ul>

      <!-- M3: scenario notes, closed by default. Holds the zone definitions and the elapsed and underway note. -->
      <details class="more pk-scenario" open={printing}>
        <summary>{tr("pkScenarioSummary")}</summary>
        <ul class="plainlist">
          <li><span class="pk-sw pk-sw-ind" aria-hidden="true"></span><span><b>{zoneName("indicative")}</b>. {tr("pkZoneD_indicative")}</span></li>
          <li><span class="pk-sw pk-sw-scn" aria-hidden="true"></span><span><b>{zoneName("scenario")}</b>. {tr("pkZoneD_scenario")}</span></li>
          <li><span class="pk-sw pk-sw-cal" aria-hidden="true"></span><span><b>{zoneName("calibrated")}</b>. {tr("pkZoneD_calibrated")}</span></li>
        </ul>
        {#if elapsed.length > 0 && underway}
          <p class="small" data-testid="pk-timing">
            {tr("pkTiming", {
              a: elapsed[0].horizon,
              b: elapsed[elapsed.length - 1].horizon,
              from: monthLabel(elapsed[0].month),
              to: monthLabel(elapsed[elapsed.length - 1].month),
              c: underway.horizon,
              cm: monthLabel(underway.month),
              d: day(fan.decision_date),
            })}
          </p>
        {/if}
      </details>

      <!-- M3: the single legal notice stays visible; all other attribution detail is in the source disclosure. -->
      <p class="small pk-caption" data-testid="pk-caption" lang="en">
        NHSBSA Finalised SCMD, Open Government Licence v3.0. {fan.series.vmp_name}, unit {summary.unit}.
      </p>

      <!-- M3: validation, closed by default. -->
      <details class="more pk-validation" open={printing}>
        <summary>{tr("pkHowValidated")}</summary>
        <div data-testid="pk-validation">
          <h4>{tr("pkValidationTitle")}</h4>
          <p>{tr("pkValidationBody", { u: fan.historical_validation.useful_fan_horizon_months, p: fan.historical_validation.point_skill_horizon_months })}</p>
          <p class="small"><span>{tr("pkScopeLabel")}:</span> <span>{tr("pkScopeText")}</span></p>
        </div>
      </details>

      <details class="more pk-table" open={printing}>
        <summary>{tr("pkTableSummary")}</summary>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex: keyboard access to the horizontally scrolling table -->
        <div class="twrap pk-twrap" role="region" tabindex="0" aria-label={tr("pkTableSummary")}>
          <table>
            <thead>
              <tr><th scope="col" class="pk-num">{tr("pkColHorizon")}</th><th scope="col">{tr("pkColMonth")}</th><th scope="col">{tr("pkColZone")}</th><th scope="col">{tr("pkColTiming")}</th><th scope="col" class="pk-num">{tr("pkColMedian")}</th><th scope="col" class="pk-num">{tr("pkColRange")}</th></tr>
            </thead>
            <tbody>
              {#each monthly as p (p.horizon)}
                <tr data-zone={p.zone}>
                  <td class="pk-num">{p.horizon}</td><td>{monthLabel(p.month)}</td><td>{zoneName(p.zone)}</td><td>{timingName(p.timing)}</td><td class="pk-num">{num(p.median)}</td><td class="pk-num">{rangeText(p)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
    {@render picker()}

    <!-- M3: pack facts (unit, issue, data to, group) stay reachable in the persistence disclosure. -->
    <details class="more pk-pers-details" open={printing}>
      <summary>{tr("pkPersistenceSummary")}</summary>
      <dl class="loc-meta pk-facts" data-testid="pk-facts">
        <div><dt>{tr("pkUnit")}</dt><dd lang="en" data-testid="pk-unit">{summary.unit}</dd></div>
        <div><dt>{tr("pkIssue")}</dt><dd data-testid="pk-issue">{day(loaded.pack.record.issue_date)}</dd></div>
        <div><dt>{tr("pkDataTo")}</dt><dd>{monthLabel(summary.latestObservedMonth)}</dd></div>
        <div><dt>{tr("pkGroupLabel")}</dt><dd>{tr(groupKey(summary.selectionGroup))}</dd></div>
      </dl>

      <section class="pk-pers" aria-labelledby="pk-pers-h" data-testid="pk-persistence">
        <h3 id="pk-pers-h">{tr("pkPersTitle", { y: yearLabel(parts(pers.window_start).y) })}</h3>
        <p data-testid="pk-pers-sentence">
          {tr("pkPersSentence", {
            from: monthLabel(pers.window_start),
            to: monthLabel(pers.window_end),
            pct: pct(pers.threshold_fraction),
            tf: monthLabel(addMonths(fan.last_data_month, -11)),
            tt: monthLabel(fan.last_data_month),
            tot: num(pers.trailing_12_total),
            thr: num(pers.threshold_quantity),
            u: summary.unit,
          })}
        </p>
        <ul class="plainlist pk-models">
          {#each MODELS as m (m.id)}
            {@const est = pers.models[m.id]}
            <li class="pk-model" data-testid="pk-model" data-model={m.id}>
              <div class="pk-model-head">
                <span class="pk-model-name" lang="en">{tr(m.name)}</span>
                {#if pers.preferred_on_sealed_evidence === m.id}
                  <span>{tr("pkModelPreferred")}</span>
                {/if}
              </div>
              <span class="pk-prob" data-testid="pk-prob">{pct(est.probability)}</span>
              <div class="pk-meter" aria-hidden="true"><span style="width:{(est.probability * 100).toFixed(1)}%"></span></div>
              <span class="small">{tr("pkPersBasis", { d: est.calibration_dates, n: num(est.calibration_pairs) })}</span>
            </li>
          {/each}
        </ul>
        <p class="pk-nottested" data-testid="pk-nottested"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg><span>{tr("pkPersNoTest")}</span></p>
      </section>
    </details>

    <!-- M3: source and attribution detail, closed by default. The single legal notice above stays visible. -->
    <details class="more pk-source-details" open={printing}>
      <summary>{tr("pkSourceSummary")}</summary>
      <section class="pk-source" aria-labelledby="pk-src-h" data-testid="pk-source">
        <h3 id="pk-src-h">{tr("pkSourceTitle")}</h3>
        <p>{tr("pkSourceBody", { d: day(lastAccessed) })}</p>
        <p class="small">{tr("pkSourceReview")}</p>
        <div class="chips">
          <a class="btn btn-2 btn-sm" href={fan.provenance.dataset.url} target="_blank" rel="noopener noreferrer">{tr("pkLinkData")}</a>
          <a class="btn btn-2 btn-sm" href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer">{tr("pkLinkLicence")}</a>
        </div>
      </section>
    </details>
  {/if}

  {#if issues.length > 0}
    <!-- M3: edition diagnostics, closed by default. Keeps the packs that failed the checks reachable. -->
    <details class="more pk-issues-details" open={printing}>
      <summary>{tr("pkDiagnosticsSummary")}</summary>
      <div class="pk-issues-note" role="note" data-testid="pk-issues">
        <h3><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{tr("pkIssuesTitle")}</h3>
        <p>{tr("pkIssuesBody")}</p>
        <ul class="plainlist">{#each issues as issue (issue.id)}<li lang="en"><code>{issue.id}</code>: {issue.reason}</li>{/each}</ul>
      </div>
    </details>
  {/if}
</div>

<style>
  /* One distinct data-status line for the active NHS pack and its limit. */
  .data-status {
    margin: 0 0 var(--s4);
    padding: var(--s3) 0;
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    color: var(--ink);
    font-size: max(16px, var(--t-md));
    line-height: 1.5;
  }
  .data-status p {
    margin: 0;
  }
  .data-status p + p {
    margin-top: var(--s1);
  }
  .ds-label,
  .ds-limit-label {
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

  /* M3: closed disclosures. Summaries name what they hold, at the 16 px floor. */
  .pk details.more summary {
    font-size: max(16px, var(--t-md));
    font-weight: 600;
    color: var(--ink-2);
    cursor: pointer;
    padding: var(--s1) 0;
  }
  .pk details.more summary:hover {
    color: var(--ink);
  }
  .pk details.more summary:focus-visible {
    outline: 2px solid var(--link);
    outline-offset: 2px;
  }
  .pk-scenario,
  .pk-validation,
  .pk-source-details,
  .pk-pers-details,
  .pk-issues-details {
    margin-top: var(--s3);
  }

  /* Demoted secondary note for packs left out of the chart. */
  .pk-issues-note {
    margin: 0;
    padding-top: var(--s3);
    color: var(--ink-2);
    font-size: max(16px, var(--t-md));
    line-height: 1.5;
  }
  .pk-issues-note h3 {
    display: flex;
    align-items: center;
    gap: var(--s2);
    margin: 0 0 var(--s1);
    color: var(--ink-2);
    font-size: max(16px, var(--t-md));
    font-weight: 600;
  }
  .pk-issues-note p {
    margin: 0 0 var(--s1);
  }
  .pk-issues-note ul {
    margin: 0;
  }
  .pk-issues-note code {
    font-size: max(16px, var(--t-md));
  }

  /* Minimum 16 px for findings, warnings, actions and substantive detail. */
  .pk .small,
  .pk .tag,
  .pk .btn,
  .pk-nottested {
    font-size: max(16px, var(--t-md));
  }
  .pk-nottested {
    line-height: 1.5;
  }
  .pk-twrap { max-width: 100%; overflow-x: auto; }
  .pk-twrap:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .pk-twrap table { width: 100%; min-width: 45rem; border-collapse: collapse; }
  .pk-twrap th, .pk-twrap td { border: 0; border-bottom: 1px solid var(--line); text-align: left; font-size: max(16px, var(--t-md)); }
  .pk-twrap th.pk-num, .pk-twrap td.pk-num { text-align: right; font-variant-numeric: tabular-nums; }
</style>
