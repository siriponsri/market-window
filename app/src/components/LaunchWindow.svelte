<script lang="ts">
  import type { DossierView } from "../lib/view.ts";
  import { dayNumber, durationText, formatDay, monthsAndDays, parseDay } from "../lib/dates.ts";
  import { tr, ui } from "../lib/state.svelte.ts";

  let { view, target, onTarget }: { view: DossierView; target: string; onTarget: (value: string) => void } = $props();

  const origin = $derived(view.window.cutoff);
  const last = $derived(view.window.last_supported);
  const h12 = $derived(view.window.horizons[0].ends_on);

  type Kind = "none" | "invalid" | "before" | "inside" | "gap";
  const kind: Kind = $derived.by(() => {
    if (!target) return "none";
    if (!parseDay(target)) return "invalid";
    const t = dayNumber(target);
    if (t <= dayNumber(origin)) return "before";
    return t <= dayNumber(last) ? "inside" : "gap";
  });
  const shown = $derived(kind === "inside" || kind === "gap");
  const gapText = $derived(kind === "gap" ? durationText(monthsAndDays(last, target), ui.lang) : "");

  // Time axis: origin to the later of the last supported date and the target.
  const end = $derived(kind === "gap" ? target : last);
  const span = $derived(dayNumber(end) - dayNumber(origin));
  const at = (iso: string) => (dayNumber(iso) - dayNumber(origin)) / span;

  type Item = { id: string; iso: string; title: string; pos: number; prefer: "up" | "down"; target: boolean };
  const items: Item[] = $derived([
    { id: "origin", iso: origin, title: tr("tickOrigin"), pos: 0, prefer: "up", target: false },
    { id: "last", iso: last, title: tr("tickLast"), pos: at(last), prefer: "up", target: false },
    { id: "h12", iso: h12, title: tr("tick12"), pos: at(h12), prefer: "down", target: false },
    ...(shown ? [{ id: "tgt", iso: target, title: tr("tickTarget"), pos: at(target), prefer: "down" as const, target: true }] : []),
  ]);

  let W = $state(640);
  let widths = $state<Record<string, number>>({});
  const LABEL_H = 48;
  const AXIS_TOP = LABEL_H + 12;
  const AXIS_H = 22;

  // Direct labels sit above or below the axis. A label that would touch another moves to the next row.
  const placed = $derived.by(() => {
    const slots: Record<string, [number, number][]> = { up: [], down: [], down2: [] };
    return items.map((item) => {
      const w = widths[item.id] ?? 120;
      const x = item.pos * W;
      let x0 = x - w / 2;
      let align: "left" | "center" | "right" = "center";
      if (x0 < 0) {
        x0 = 0;
        align = "left";
      }
      if (x0 + w > W) {
        x0 = W - w;
        align = "right";
      }
      const order = item.prefer === "up" ? ["up", "down", "down2"] : ["down", "up", "down2"];
      const slot = order.find((s) => slots[s].every(([a, b]) => x0 + w + 10 <= a || x0 >= b + 10)) ?? "down2";
      slots[slot].push([x0, x0 + w]);
      const top = slot === "up" ? 0 : slot === "down" ? AXIS_TOP + AXIS_H + 14 : AXIS_TOP + AXIS_H + 14 + LABEL_H + 4;
      return { ...item, x0, top, align };
    });
  });
  const trackH = $derived(Math.max(...placed.map((p) => p.top + LABEL_H), AXIS_TOP + AXIS_H + 14 + LABEL_H));

  const ariaLabel = $derived(
    tr("trackLabel", {
      from: formatDay(origin, ui.lang),
      to: formatDay(end, ui.lang),
      sup: formatDay(last, ui.lang),
      tail:
        kind === "gap"
          ? tr("trackTailGap", { sup: formatDay(last, ui.lang), tgt: formatDay(target, ui.lang) })
          : kind === "inside"
            ? tr("trackTailInside", { tgt: formatDay(target, ui.lang) })
            : tr("trackTailNone"),
    }),
  );

  const lede = $derived(kind === "gap" ? tr("windowLedeGap") : kind === "inside" ? tr("windowLedeInside") : tr("windowLedeNone"));
  const foot = $derived(
    kind === "gap"
      ? tr("gapFoot")
      : kind === "inside"
        ? tr("insideFoot", { date: formatDay(last, ui.lang) })
        : tr("noneFoot", { date: formatDay(last, ui.lang) }),
  );

  // Thai compounds must not break mid-word (owner rule 1). The lede carries the compound "เป้าหมาย",
  // which Thai line breaking may split at 390 px. The i18n strings stay untouched: the rendered lede is
  // split around the compound here and each occurrence is wrapped so it can only wrap as a whole word.
  const LEDE_COMPOUND = "เป้าหมาย";
  type LedeSeg = { text: string; keep: boolean };
  const ledeSegs: LedeSeg[] = $derived.by(() => {
    if (ui.lang !== "th" || !lede.includes(LEDE_COMPOUND)) return [{ text: lede, keep: false }];
    const parts = lede.split(LEDE_COMPOUND);
    const segs: LedeSeg[] = [];
    parts.forEach((text, i) => {
      if (i > 0) segs.push({ text: LEDE_COMPOUND, keep: true });
      segs.push({ text, keep: false });
    });
    return segs;
  });

  // The polite status region reuses the visible comparison string, so what is announced is
  // exactly what the gap note shows (inside pill for within-span dates, gap pill with the
  // same duration text otherwise).
  const comparison = $derived(
    kind === "gap" ? tr("gapPill", { d: gapText }) : kind === "inside" ? tr("insidePill") : "",
  );

  // The timeline lives in a native disclosure. It opens by itself when a target is accepted
  // and closes when the target is cleared. Setting the open property moves no focus, and the
  // user can close it again: this effect only reruns when the target state changes.
  let timeline = $state<HTMLDetailsElement>();
  $effect(() => {
    if (timeline) timeline.open = shown;
  });
</script>

<section class="panel launch-action" aria-labelledby="w-h">
  <div class="panel-head"><h2 id="w-h">{tr("windowTitle")}</h2><span class="panel-meta">{tr("windowMeta")}</span></div>
  <div class="panel-body">
    <div class="dates">
      <div class="date">
        <p class="k">{tr("lastSupported")}</p>
        <p class="v" data-testid="last-supported">{formatDay(last, ui.lang)}</p>
      </div>
      <div class="gapslot" class:shown={shown}>
        {#if kind === "gap"}
          <span class="gapnote" data-testid="gap-pill">{tr("gapPill", { d: gapText })}</span>
        {:else if kind === "inside"}
          <span class="gapnote inside" data-testid="gap-pill">{tr("insidePill")}</span>
        {/if}
      </div>
      <div class="date r">
        <p class="k">{tr("targetLabel")}</p>
        <p class="v" class:unset={!shown} data-testid="target-shown">{shown ? formatDay(target, ui.lang) : tr("targetNotSet")}</p>
      </div>
    </div>

    <form class="target-form" onsubmit={(e) => e.preventDefault()}>
      <label>
        {tr("targetInput")}
        <input
          type="date"
          data-testid="target-input"
          value={parseDay(target) ? target : ""}
          aria-invalid={kind === "before" || kind === "invalid"}
          aria-describedby="target-hint target-msg"
          oninput={(e) => onTarget(e.currentTarget.value)} />
      </label>
      {#if target}<button type="button" class="btn btn-2 btn-sm" onclick={() => onTarget("")}>{tr("targetClear")}</button>{/if}
    </form>
    <p class="small mt" id="target-hint">{tr("targetHint")}</p>
    <p class="field-msg" id="target-msg" role="status">
      {#if kind === "before"}<svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>{tr("targetBeforeOrigin", { date: formatDay(origin, ui.lang) })}
      {:else if kind === "invalid"}<svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>{tr("targetInvalid")}{/if}
    </p>
    <!-- Persistent polite region, mounted with the page. It announces the comparison text
         whenever an accepted target changes it, reusing the visible comparison string. -->
    <p class="sr-only" role="status" data-testid="date-status">{comparison}</p>
  </div>
</section>

<div class="launch-context">
  <p class="lede">{#each ledeSegs as seg}{#if seg.keep}<span class="keep-th">{seg.text}</span>{:else}{seg.text}{/if}{/each}</p>
  <details class="timeline" data-testid="timeline" bind:this={timeline}>
    <summary>{tr("datesTable")}</summary>
    <div class="track" role="img" aria-label={ariaLabel} bind:clientWidth={W} style:height={`${trackH}px`}>
      <div class="axis" style:top={`${AXIS_TOP}px`}></div>
      <div class="sup" style:top={`${AXIS_TOP}px`} style:width={`${at(last) * 100}%`}></div>
      {#if kind === "gap"}
        <div class="gap" data-testid="gap-hatch" style:top={`${AXIS_TOP}px`} style:left={`${at(last) * 100}%`} style:width={`${(1 - at(last)) * 100}%`}></div>
      {/if}
      {#each placed as p (p.id)}
        <span class="tick" class:tgt={p.target} style:top={`${AXIS_TOP - 6}px`} style:left={`calc(${p.pos * 100}% - 1px)`}></span>
        <span class="tl" data-label={p.id} bind:offsetWidth={widths[p.id]} style:top={`${p.top}px`} style:left={`${p.x0}px`} style:text-align={p.align}>
          <b>{p.title}</b>{formatDay(p.iso, ui.lang)}
        </span>
      {/each}
    </div>

    <table class="sr-only" aria-label={tr("datesTable")}>
      <thead><tr><th scope="col">{tr("colDate")}</th><th scope="col">{tr("colMeaning")}</th></tr></thead>
      <tbody>
        <tr><td>{formatDay(origin, ui.lang)}</td><td>{tr("meanOrigin")}</td></tr>
        <tr><td>{formatDay(h12, ui.lang)}</td><td>{tr("mean12")}</td></tr>
        <tr><td>{formatDay(last, ui.lang)}</td><td>{tr("meanLast")}</td></tr>
        {#if shown}<tr><td>{formatDay(target, ui.lang)}</td><td>{tr("meanTarget")}</td></tr>{/if}
      </tbody>
    </table>
    <p class="track-foot">{foot}</p>
  </details>
</div>
