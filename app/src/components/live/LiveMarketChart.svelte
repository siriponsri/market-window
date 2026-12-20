<script lang="ts">
  import { addMonths, type ForecastResult, type ScmdVmp } from "../../lib/live/index.ts";
  import { formatPeriod } from "../../lib/liveDossier.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";

  let {
    vmp,
    provisionalMonths,
    forecast,
    printing,
  }: {
    vmp: ScmdVmp;
    provisionalMonths: string[];
    forecast: ForecastResult | null;
    printing: boolean;
  } = $props();

  let width = $state(0);
  const W = $derived(width > 0 ? width : 720);
  const narrow = $derived(W < 560);
  const H = $derived(narrow ? 270 : 300);
  const ML = 58;
  const MR = 14;
  const MT = 14;
  const MB = 36;
  const pw = $derived(W - ML - MR);
  const ph = $derived(H - MT - MB);

  const observed = $derived([...vmp.series].sort((a, b) => a.period.localeCompare(b.period)));
  const forecastPoints = $derived(forecast?.points ?? []);
  const firstPeriod = $derived(observed[0]?.period ?? "");
  const lastObserved = $derived(observed[observed.length - 1]?.period ?? "");
  const lastPeriod = $derived(forecastPoints[forecastPoints.length - 1]?.period ?? lastObserved);

  const months = $derived.by(() => {
    if (!firstPeriod) return [] as string[];
    const out: string[] = [];
    let period = firstPeriod;
    for (let i = 0; i < 240; i += 1) {
      out.push(period);
      if (period >= lastPeriod) break;
      period = addMonths(period, 1);
    }
    return out;
  });
  const indexOf = $derived(new Map(months.map((period, index) => [period, index])));

  const n = $derived(months.length);
  const slot = $derived(pw / Math.max(n, 1));
  const xCenter = (index: number) => ML + (index + 0.5) * slot;
  const xAt = (period: string) => {
    const index = indexOf.get(period);
    return index === undefined ? ML : xCenter(index);
  };

  const maxValue = $derived.by(() => {
    let max = 0;
    for (const point of observed) max = Math.max(max, point.value);
    for (const point of forecastPoints) max = Math.max(max, point.mean, point.upper80);
    return max > 0 ? max : 1;
  });

  const axis = $derived.by(() => {
    const raw = maxValue / 4;
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((k) => k * magnitude).find((value) => value >= raw) ?? raw;
    const top = Math.ceil(maxValue / step) * step;
    const ticks: number[] = [];
    for (let value = 0; value <= top + step / 1000; value += step) ticks.push(Math.round(value / step) * step);
    return { top: top > 0 ? top : step, ticks };
  });
  const y = (value: number) => MT + ph - (Math.max(0, value) / axis.top) * ph;

  const barWidth = $derived(Math.max(2, slot * 0.62));
  const provisionalSet = $derived(new Set(provisionalMonths));

  const bandPath = $derived.by(() => {
    const points = forecastPoints.map((point) => ({
      x: xAt(point.period ?? ""),
      lo: y(point.lower80),
      hi: y(point.upper80),
    }));
    if (points.length === 0) return "";
    const up = points.map((point) => `${point.x.toFixed(1)},${point.hi.toFixed(1)}`).join("L");
    const down = [...points].reverse().map((point) => `${point.x.toFixed(1)},${point.lo.toFixed(1)}`).join("L");
    return `M${up}L${down}Z`;
  });
  const meanPath = $derived.by(() => {
    if (forecastPoints.length === 0) return "";
    return forecastPoints
      .map((point, index) => `${index === 0 ? "M" : "L"}${xAt(point.period ?? "").toFixed(1)},${y(point.mean).toFixed(1)}`)
      .join("");
  });

  const xTicks = $derived.by(() => {
    if (n === 0) return [] as { index: number; label: string; anchor: "start" | "middle" | "end" }[];
    const step = Math.max(1, Math.ceil(n / (narrow ? 4 : 6)));
    const indices: number[] = [];
    for (let index = 0; index < n; index += step) indices.push(index);
    const last = n - 1;
    if (indices[indices.length - 1] !== last) {
      if (last - indices[indices.length - 1] < Math.max(1, Math.round(step / 2))) indices[indices.length - 1] = last;
      else indices.push(last);
    }
    return indices.map((index, at): { index: number; label: string; anchor: "start" | "middle" | "end" } => {
      const anchor: "start" | "middle" | "end" = at === 0 && index === 0 ? "start" : index === last ? "end" : "middle";
      return {
        index,
        label: formatPeriod(months[index], ui.lang),
        anchor,
      };
    });
  });

  const xText = (tick: { index: number; anchor: "start" | "middle" | "end" }) =>
    tick.anchor === "start" ? ML : tick.anchor === "end" ? W - MR : xCenter(tick.index);

  const nf0 = (value: number) => new Intl.NumberFormat(ui.lang === "th" ? "th-TH-u-nu-latn" : "en-US", { maximumFractionDigits: 0 }).format(value);
  const compact = (value: number) =>
    new Intl.NumberFormat(ui.lang === "th" ? "th-TH-u-nu-latn" : "en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);

  const chartLabel = $derived(
    observed.length > 0
      ? forecast
        ? tr("liveChartLabel", {
            name: vmp.name,
            from: formatPeriod(firstPeriod, ui.lang),
            to: formatPeriod(lastObserved, ui.lang),
            h: forecast.horizon,
          })
        : tr("liveChartObservedLabel", {
            name: vmp.name,
            from: formatPeriod(firstPeriod, ui.lang),
            to: formatPeriod(lastObserved, ui.lang),
          })
      : vmp.name,
  );

  const tableRows = $derived.by(() => {
    const rows: { period: string; series: string; value: number; lower: number | null; upper: number | null }[] = [];
    for (const point of observed) {
      rows.push({ period: point.period, series: tr("lblObserved"), value: point.value, lower: null, upper: null });
    }
    for (const point of forecastPoints) {
      rows.push({
        period: point.period ?? "",
        series: tr("lblForecast"),
        value: point.mean,
        lower: point.lower80,
        upper: point.upper80,
      });
    }
    return rows;
  });
  const hasProvisional = $derived(observed.some((point) => provisionalSet.has(point.period)));
</script>

<figure class="live-chart" bind:clientWidth={width}>
  {#if observed.length === 0}
    <p class="live-empty" role="status">{tr("liveEmpty")}</p>
  {:else}
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      role="img"
      aria-label={chartLabel}
      data-testid="live-market-chart"
    >
      <defs>
        <pattern id="live-hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="var(--surface-2)"/>
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--bar)" stroke-width="2.6"/>
        </pattern>
      </defs>
      {#each axis.ticks as tick (tick)}
        <line class="live-gridline" x1={ML} x2={W - MR} y1={y(tick)} y2={y(tick)}/>
        <text class="live-axis" x={ML - 8} y={y(tick) + 4} text-anchor="end">{compact(tick)}</text>
      {/each}
      <line class="live-baseline" x1={ML} x2={W - MR} y1={y(0)} y2={y(0)}/>
      {#if bandPath}
        <path class="live-band" d={bandPath}/>
      {/if}
      {#each observed as point (point.period)}
        {@const cx = xAt(point.period)}
        <rect
          class:live-bar={!provisionalSet.has(point.period)}
          class:live-bar-pro={provisionalSet.has(point.period)}
          x={cx - barWidth / 2}
          y={y(point.value)}
          width={barWidth}
          height={Math.max(1, y(0) - y(point.value))}
          rx="1"
        >
          <title>{formatPeriod(point.period, ui.lang)}: {nf0(point.value)}</title>
        </rect>
      {/each}
      {#if meanPath}
        <path class="live-mean" d={meanPath}/>
      {/if}
      {#each xTicks as tick (tick.index)}
        <text class="live-axis" x={xText(tick)} y={H - 10} text-anchor={tick.anchor}>
          {tick.label}
        </text>
      {/each}
    </svg>
    <ul class="live-key">
      <li><span class="live-sw live-sw-obs" aria-hidden="true"></span>{tr("liveChartObserved")}</li>
      {#if hasProvisional}
        <li><span class="live-sw live-sw-pro" aria-hidden="true"></span>{tr("liveChartProvisional")}</li>
      {/if}
      {#if forecast}
        <li><span class="live-sw live-sw-mean" aria-hidden="true"></span>{tr("liveChartForecast")} ({tr("liveChartMean")})</li>
        <li><span class="live-sw live-sw-band" aria-hidden="true"></span>{tr("liveChartBand")}</li>
      {/if}
    </ul>
    <details class="more live-more" open={printing}>
      <summary>{tr("liveChartData")}</summary>
      <div class="tablewrap live-tablewrap">
        <table class="live-table">
          <caption class="sr-only">{tr("liveChartData")}</caption>
          <thead>
            <tr>
              <th scope="col">{tr("pkColMonth")}</th>
              <th scope="col">{tr("liveColSeries")}</th>
              <th scope="col" class="num">{tr("rpColValue")}</th>
              <th scope="col" class="num">{tr("liveColLower")}</th>
              <th scope="col" class="num">{tr("liveColUpper")}</th>
            </tr>
          </thead>
          <tbody>
            {#each tableRows as row (`${row.series}-${row.period}`)}
              <tr>
                <td>{row.period ? formatPeriod(row.period, ui.lang) : tr("liveNone")}</td>
                <td>{row.series}</td>
                <td class="num">{nf0(row.value)}</td>
                <td class="num">{row.lower === null ? "" : nf0(row.lower)}</td>
                <td class="num">{row.upper === null ? "" : nf0(row.upper)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </details>
  {/if}
</figure>
