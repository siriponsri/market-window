<script lang="ts">
  import SourceCell from "../SourceCell.svelte";
  import PageHeader from "../../PageHeader.svelte";
  import { tr } from "../../../lib/state.svelte.ts";
  import type { ProjectedRow } from "../../../lib/g3/index.ts";
  import type { ViewProps } from "./ModuleHost.svelte";

  let { model, lang, drugId, target, onaction }: ViewProps = $props();

  const S = {
    en: {
      title: "Product Scout",
      lede: "Candidates in the released order, with a preference score you can read and adjust. The released rank and the model estimate come from the frozen pack and never change here.",
      invariant: "Changing the weights or the target never changes the released rank or the model estimate (M3). It only changes the preference score beside them.",
      controlsTitle: "Weights and target",
      controlsMeta: "Your inputs, logged with the edition",
      adjustWeights: "Adjust preference weights",
      wLabel: "W: position in the released ranking",
      tLabel: "T: procurement match",
      fLabel: "F: capability match",
      wHint: "Taken from the model score within the full eligible roster.",
      tHint: "1 when a procurement match is confirmed, 0 only after a completed scoped search, otherwise unknown.",
      fHint: "1 when a capability match is confirmed, 0 only on a documented mismatch, otherwise unknown.",
      sum: "Sum of weights",
      sumOk: "The weights sum to 1.",
      sumBad: "The weights must sum to 1. They sum to {s}.",
      weightBad: "Enter a decimal between 0 and 1.",
      apply: "Apply weights",
      reset: "Reset to 50/25/25",
      targetLabel: "Launch target",
      targetHint: "Your own planning date. It is logged with the run and does not move any rank.",
      applying: "Calculating",
      resultsTitle: "Candidates",
      resultsMeta: "Released order, ties kept as released",
      colDrug: "Drug",
      colRank: "Released rank",
      colM3: "Model estimate (M3)",
      colScore: "Preference score",
      colParts: "W, T, F",
      showAll: "Show all {n} drugs",
      showFewer: "Show fewer",
      rankValue: "{r} of {n}",
      tie: "Tied with {k} other",
      tieMany: "Tied with {k} others",
      noTie: "No tie",
      m3Note: "Calibrated, not validated for a single drug.",
      points: "{p}/100",
      range: "{a} to {b} out of 100",
      needsEvidence: "Needs evidence",
      complete: "Complete",
      noComposite: "No composite",
      noCompositeAmbiguous: "Identity is ambiguous, so no score is shown.",
      unknown: "Unknown",
      undefinedW: "Undefined (one eligible candidate)",
      confirmed: "Confirmed",
      partsFor: "W {w}, T {t}, F {f}",
      scoreBar: "Preference score {text}",
      barPoint: "Score",
      barUnknown: "Unknown part: could rise to the upper bound if the missing match is confirmed",
      empty: "No candidates for this view. Import a portfolio or open a dossier.",
      importLink: "Import a portfolio",
      openDossier: "Open dossier",
      basisTitle: "Basis and sources",
      basisW: "W is the ascending midrank of the model score, minus 1, divided by N minus 1, within one eligible origin and horizon (N is the whole roster, not your list).",
      basisTie: "Complete ties are ordered by stable dossier ID and shown as tied.",
      basisSum: "Composite = 100 x (wW x W + wT x T + wF x F). A missing T or F is bounded between 0 and 1.",
      edition: "Edition",
      asOf: "As of",
      weightsLogged: "Weights in force",
      sourceHead: "Source",
      locatorHead: "Locator",
      noSources: "No source is listed for this view.",
      statusUnavailable: "This view is unavailable for this edition. Nothing is shown.",
      statusIncompatible: "The installed edition is not compatible with the base pack, so the view stays closed.",
      statusPartial: "Only part of this view is available for this edition.",
      noReader: "The Scout reader is not installed in this build. Nothing is shown, so nothing here can be mistaken for a result.",
      failed: "Product Scout could not be read.",
      loading: "Loading Product Scout",
      synthetic: "Synthetic example inputs",
      exampleRow: "T and F are invented example values.",
      back: "Back to the dossier",
      lastRun: "Last applied: {w} / {t} / {f}",
    },
    th: {
      title: "คัดเลือกผลิตภัณฑ์",
      lede: "ผู้สมัครเรียงตามอันดับที่เผยแพร่ พร้อมคะแนนความเหมาะสมที่อ่านและปรับน้ำหนักได้ อันดับที่เผยแพร่และค่าประมาณของแบบจำลองมาจากชุดข้อมูลที่ล็อกไว้ และไม่เปลี่ยนที่นี่",
      invariant: "การเปลี่ยนน้ำหนักหรือวันเป้าหมายไม่เปลี่ยนอันดับที่เผยแพร่หรือค่าประมาณของแบบจำลอง (M3) เปลี่ยนเฉพาะคะแนนความเหมาะสมที่อยู่ข้างกัน",
      controlsTitle: "น้ำหนักและวันเป้าหมาย",
      controlsMeta: "ค่าที่คุณกำหนด บันทึกพร้อมรุ่นข้อมูล",
      adjustWeights: "ปรับน้ำหนักความสำคัญ",
      wLabel: "W: ตำแหน่งในอันดับที่เผยแพร่",
      tLabel: "T: ความตรงด้านการจัดซื้อ",
      fLabel: "F: ความตรงด้านศักยภาพการผลิต",
      wHint: "ได้จากคะแนนของแบบจำลองเทียบกับรายชื่อที่มีสิทธิ์ทั้งหมด",
      tHint: "เป็น 1 เมื่อยืนยันความตรงด้านจัดซื้อ เป็น 0 ได้เมื่อค้นหาตามขอบเขตเสร็จสมบูรณ์เท่านั้น มิฉะนั้นถือว่าไม่ทราบ",
      fHint: "เป็น 1 เมื่อยืนยันความตรงด้านศักยภาพ เป็น 0 ได้เมื่อมีเอกสารว่าไม่ตรงเท่านั้น มิฉะนั้นถือว่าไม่ทราบ",
      sum: "ผลรวมน้ำหนัก",
      sumOk: "น้ำหนักรวมกันเท่ากับ 1",
      sumBad: "น้ำหนักต้องรวมกันเท่ากับ 1 ขณะนี้รวมได้ {s}",
      weightBad: "ใส่ทศนิยมระหว่าง 0 ถึง 1",
      apply: "ใช้น้ำหนักนี้",
      reset: "คืนค่า 50/25/25",
      targetLabel: "วันเป้าหมายเปิดตัว",
      targetHint: "วันวางแผนของคุณเอง บันทึกไว้กับการคำนวณ และไม่ทำให้อันดับใดเปลี่ยน",
      applying: "กำลังคำนวณ",
      resultsTitle: "ผู้สมัคร",
      resultsMeta: "เรียงตามอันดับที่เผยแพร่ คงอันดับเท่ากันตามที่เผยแพร่",
      colDrug: "ยา",
      colRank: "อันดับที่เผยแพร่",
      colM3: "ค่าประมาณของแบบจำลอง (M3)",
      colScore: "คะแนนความเหมาะสม",
      colParts: "W, T, F",
      showAll: "แสดงยาทั้งหมด {n} รายการ",
      showFewer: "แสดงน้อยลง",
      rankValue: "{r} จาก {n}",
      tie: "เท่ากับอีก {k} รายการ",
      tieMany: "เท่ากับอีก {k} รายการ",
      noTie: "ไม่มีอันดับเท่ากัน",
      m3Note: "ปรับเทียบแล้ว แต่ยังไม่ได้ตรวจสอบสำหรับยารายตัว",
      points: "{p}/100",
      range: "{a} ถึง {b} จาก 100",
      needsEvidence: "ต้องการหลักฐานเพิ่ม",
      complete: "ครบถ้วน",
      noComposite: "ไม่มีคะแนนรวม",
      noCompositeAmbiguous: "ตัวตนของยากำกวม จึงไม่แสดงคะแนน",
      unknown: "ไม่ทราบ",
      undefinedW: "นิยามไม่ได้ (มีผู้สมัครที่มีสิทธิ์เพียงรายเดียว)",
      confirmed: "ยืนยันแล้ว",
      partsFor: "W {w}, T {t}, F {f}",
      scoreBar: "คะแนนความเหมาะสม {text}",
      barPoint: "คะแนน",
      barUnknown: "ส่วนที่ไม่ทราบ: อาจสูงขึ้นถึงขอบบนหากยืนยันความตรงที่ขาดอยู่",
      empty: "ไม่มีผู้สมัครในมุมมองนี้ นำเข้าพอร์ตโฟลิโอหรือเปิดแฟ้มข้อมูลยา",
      importLink: "นำเข้าพอร์ตโฟลิโอ",
      openDossier: "เปิดแฟ้มข้อมูลยา",
      basisTitle: "หลักการและแหล่งที่มา",
      basisW: "W คือมิดแรงก์ (midrank) จากน้อยไปมากของคะแนนแบบจำลอง ลบ 1 หารด้วย N ลบ 1 ภายในต้นทางและช่วงเวลาที่มีสิทธิ์หนึ่งชุด (N คือรายชื่อทั้งหมด ไม่ใช่รายการของคุณ)",
      basisTie: "อันดับเท่ากันทั้งหมดเรียงตามรหัสแฟ้มข้อมูลยา และแสดงว่าเท่ากัน",
      basisSum: "คะแนนรวม = 100 x (wW x W + wT x T + wF x F) ค่า T หรือ F ที่ขาดจะถูกจำกัดช่วงระหว่าง 0 ถึง 1",
      edition: "รุ่น",
      asOf: "ข้อมูล ณ วันที่",
      weightsLogged: "น้ำหนักที่ใช้อยู่",
      sourceHead: "แหล่งที่มา",
      locatorHead: "ตำแหน่งอ้างอิง",
      noSources: "ไม่มีแหล่งที่มาที่ระบุสำหรับมุมมองนี้",
      statusUnavailable: "มุมมองนี้ไม่พร้อมใช้งานสำหรับรุ่นข้อมูลนี้ จึงไม่แสดงข้อมูล",
      statusIncompatible: "รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก มุมมองนี้จึงปิดไว้",
      statusPartial: "มุมมองนี้พร้อมใช้งานเพียงบางส่วนสำหรับรุ่นข้อมูลนี้",
      noReader: "รุ่นนี้ยังไม่ได้ติดตั้งตัวอ่านคัดเลือกผลิตภัณฑ์ จึงไม่แสดงข้อมูล และไม่มีสิ่งใดที่จะถูกเข้าใจผิดว่าเป็นผลลัพธ์",
      failed: "ไม่สามารถอ่านคัดเลือกผลิตภัณฑ์ได้",
      loading: "กำลังโหลดคัดเลือกผลิตภัณฑ์",
      synthetic: "ข้อมูลนำเข้าตัวอย่างสมมติ",
      exampleRow: "ค่า T และ F เป็นตัวอย่างสมมติ",
      back: "กลับไปแฟ้มข้อมูลยา",
      lastRun: "ใช้ล่าสุด: {w} / {t} / {f}",
    },
  };
  const t = $derived(S[lang]);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));

  type State = "complete" | "needs_evidence" | "no_composite";
  interface Row {
    id: string;
    drugId: string;
    name: string;
    rank: number | null;
    rosterSize: number | null;
    tieSize: number;
    m3: number | null;
    W: number | null;
    T: number | null;
    F: number | null;
    wUndefined: boolean;
    state: State;
    points: number | null;
    lower: number | null;
    upper: number | null;
    reason: string;
    locator: string;
    synthetic: boolean;
  }

  // Projection only. Rank, ties, W, T, F, points and bounds all arrive computed from the reader.
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  function toRow(r: ProjectedRow): Row {
    const bounds = Array.isArray(r.bounds) ? r.bounds : null;
    const state: State = r.state === "needs_evidence" || r.state === "no_composite" ? r.state : "complete";
    return {
      id: r.id,
      drugId: str(r.drugId),
      name: str(r.displayName) || str(r.name) || str(r.drugId),
      rank: num(r.rank),
      rosterSize: num(r.rosterSize),
      tieSize: num(r.tieSize) ?? 1,
      m3: num(r.m3),
      W: num(r.W),
      T: num(r.T),
      F: num(r.F),
      wUndefined: r.wState === "undefined",
      state,
      points: num(r.points),
      lower: num(r.lower) ?? (bounds ? num(bounds[0]) : null),
      upper: num(r.upper) ?? (bounds ? num(bounds[1]) : null),
      reason: str(r.reason),
      locator: str(r.locator),
      synthetic: r.synthetic === true,
    };
  }

  const view = $derived(model.status === "ready" ? model.view : null);

  // The last calculate result replaces the preference columns only. Rank, ties and M3 stay from the read.
  let calc = $state<Record<string, Row> | null>(null);
  const baseRows = $derived(view ? view.rows.map(toRow) : []);
  const rows = $derived(
    baseRows.map((r) => {
      const c = calc?.[r.id];
      return c ? { ...r, W: c.W, T: c.T, F: c.F, wUndefined: c.wUndefined, state: c.state, points: c.points, lower: c.lower, upper: c.upper, reason: c.reason || r.reason } : r;
    }),
  );

  const DEFAULTS = { W: "0.50", T: "0.25", F: "0.25" };
  const INITIAL_ROWS = 20;
  let showAll = $state(false);
  const visibleRows = $derived(showAll ? rows : rows.slice(0, INITIAL_ROWS));

  let weights = $state({ ...DEFAULTS });
  let targetDate = $state("");
  let applied = $state<{ W: string; T: string; F: string } | null>(null);
  let seeded = false;
  $effect(() => {
    // Seed the inputs once from the reader's weights, or from the route target.
    if (seeded || !view) return;
    const w = (view as unknown as { weights?: Record<string, string> }).weights;
    seeded = true;
    if (w && typeof w.W === "string") weights = { W: w.W, T: w.T, F: w.F };
  });
  $effect(() => {
    if (targetDate === "" && target) targetDate = target;
  });

  // Display-side hints for the weight form. The reader stays authoritative on Apply.
  const weightOk = (v: string) => /^(0(\.\d+)?|1(\.0+)?)$/.test(v.trim());
  const allOk = $derived(weightOk(weights.W) && weightOk(weights.T) && weightOk(weights.F));
  const hundredths = (v: string) => Math.round(Number(v) * 100);
  const sumHundredths = $derived(allOk ? hundredths(weights.W) + hundredths(weights.T) + hundredths(weights.F) : NaN);
  const sumText = $derived(allOk ? (sumHundredths / 100).toFixed(2) : "-");
  const sumValid = $derived(allOk && sumHundredths === 100);

  let busy = $state(false);
  let errors = $state<{ field: string; rowId: string; message: string }[]>([]);
  async function apply() {
    busy = true;
    errors = [];
    try {
      const result = await onaction({
        action: "calculate",
        module: "scout",
        payload: { drugId: drugId || undefined, weights: { ...weights }, target: targetDate || undefined },
      });
      if (result.ok) {
        applied = { ...weights };
        const data = result.data as { rows?: ProjectedRow[] } | null;
        calc = data && Array.isArray(data.rows) ? Object.fromEntries(data.rows.map((r) => [r.id, toRow(r)])) : null;
      } else {
        errors = result.errors;
      }
    } catch (error) {
      errors = [{ field: "", rowId: "", message: error instanceof Error ? error.message : String(error) }];
    } finally {
      busy = false;
    }
  }
  function reset() {
    weights = { ...DEFAULTS };
    errors = [];
  }

  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  const partText = (v: number | null) => (v === null ? t.unknown : String(Math.round(v * 1000) / 1000));
  const tenth = (v: number) => Math.round(v * 10) / 10;
  const scoreText = (r: Row) =>
    r.state === "no_composite"
      ? t.noComposite
      : r.state === "needs_evidence" && r.lower !== null && r.upper !== null
        ? fill(t.range, { a: tenth(r.lower), b: tenth(r.upper) })
        : r.points !== null
          ? fill(t.points, { p: tenth(r.points) })
          : t.unknown;
  const tieText = (r: Row) => (r.tieSize > 1 ? fill(r.tieSize > 2 ? t.tieMany : t.tie, { k: r.tieSize - 1 }) : t.noTie);

  $effect(() => {
    document.title = `${t.title} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });
  const href = (id: string) => `#/drug/${encodeURIComponent(id)}`;
</script>

{#snippet protectWords(text: string)}
  {#each text.split(/(ความเหมาะสม|เผยแพร่|น้ำหนัก|ตรวจสอบ|ขอบบน|upper bound)/) as part, i}{#if i % 2}<span class="keep">{part}</span>{:else}{part}{/if}{/each}
{/snippet}

<PageHeader title={t.title}>
  {#snippet pretitle()}
    {#if drugId}
      <nav class="crumb" aria-label={tr("crumbLabel")}>
        <a href="#/">{tr("navDossiers")}</a><span aria-hidden="true">/</span><span>{tr("railCase")}</span>
      </nav>
    {:else}
      <p>{tr("railMarketPatents")}</p>
    {/if}
  {/snippet}
</PageHeader>
<p class="lede mt">{@render protectWords(t.lede)}</p>
{#if view?.rows.length && view.rows.every((r) => r.synthetic)}<p class="chips"><span class="chip">{t.synthetic}</span></p>{/if}
{#if drugId}<p class="small mt"><a href={`#/drug/${encodeURIComponent(drugId)}`}>{t.back}</a></p>{/if}

<p class="invariant mt" data-testid="scout-invariant">
  <svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg>
  <span>{@render protectWords(t.invariant)}</span>
</p>

{#if model.status === "loading"}
  <div class="state" role="status"><h2>{t.loading}</h2></div>
{:else if model.status === "unavailable"}
  <div class="state" role="alert" data-testid="scout-unavailable">
    <p>{model.reason === "no-reader" ? t.noReader : `${t.failed} ${model.message}`}</p>
  </div>
{:else}
  {#if view && view.status !== "available"}
    <p class="notice" role="status">
      <svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>
      {view.status === "unavailable" ? t.statusUnavailable : view.status === "incompatible" ? t.statusIncompatible : t.statusPartial}
    </p>
  {/if}

  {#if !view || view.status === "available" || view.status === "partial"}
    <div class="g3-grid">
      <section class="panel" aria-labelledby="sc-res-h">
        <div class="panel-head"><h2 id="sc-res-h">{t.resultsTitle}</h2><span class="panel-meta">{t.resultsMeta}</span></div>
        {#if rows.length === 0}
          <p class="empty" data-testid="scout-empty">{t.empty} <a href="#/portfolio">{t.importLink}</a></p>
        {:else}
          <div class="twrap">
            <table class="rows" data-testid="scout-table">
              <caption class="sr-only">{t.resultsTitle}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.colDrug}</th>
                  <th scope="col" class="num"><span class="keep">{t.colRank}</span></th>
                  <th scope="col" class="num">{t.colM3}</th>
                  <th scope="col" class="num">{t.colScore}</th>
                  <th scope="col">{t.colParts}</th>
                </tr>
              </thead>
              <tbody>
                {#each visibleRows as r (r.id)}
                  <tr data-testid="scout-row" data-state={r.state}>
                    <td data-label={t.colDrug}>
                      {#if r.drugId}<a class="drug" lang="en" href={href(r.drugId)}>{#each r.name.split(/(\S+\s+\d+)$/) as part, i}{#if i === 1}<span class="name-end">{part}</span>{:else}{part}{/if}{/each}</a>{:else}<span lang="en">{r.name}</span>{/if}
                      {#if r.locator && !r.locator.startsWith("line:")}<span class="small block" lang="en">{r.locator}</span>{/if}
                      {#if r.synthetic && rows.some((other) => !other.synthetic)}<span class="small block" data-testid="scout-example">{t.exampleRow}</span>{/if}
                    </td>
                    <td class="num" data-label={t.colRank}>
                      {#if r.rank !== null && r.rosterSize !== null}<b data-testid="scout-rank">{fill(t.rankValue, { r: r.rank, n: r.rosterSize })}</b>{:else}<span>-</span>{/if}
                      <span class="small block">{tieText(r)}</span>
                    </td>
                    <td class="num" data-label={t.colM3}>
                      {#if r.m3 !== null}<b>{pct(r.m3)}</b><span class="small block">{@render protectWords(t.m3Note)}</span>{:else}<span>{t.unknown}</span>{/if}
                    </td>
                    <td class="num" data-label={t.colScore}>
                      <b data-testid="scout-score">{scoreText(r)}</b>
                      {#if r.state === "needs_evidence"}
                        <span class="status st-gap"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{t.needsEvidence}</span>
                      {:else if r.state === "no_composite"}
                        <span class="status st-none"><svg class="icon" aria-hidden="true"><use href="#i-close" /></svg>{t.noComposite}</span>
                      {:else}
                        <span class="status st-ok"><svg class="icon" aria-hidden="true"><use href="#i-check" /></svg>{t.complete}</span>
                      {/if}
                      {#if r.state !== "no_composite" && (r.points !== null || (r.lower !== null && r.upper !== null))}
                        {@const lo = r.state === "needs_evidence" && r.lower !== null ? r.lower : (r.points ?? 0)}
                        {@const hi = r.state === "needs_evidence" && r.upper !== null ? r.upper : (r.points ?? 0)}
                        <div class="bar" role="img" aria-label={fill(t.scoreBar, { text: scoreText(r) })}>
                          <span class="fill" style="width:{lo}%"></span>
                          {#if hi > lo}<span class="unk" style="left:{lo}%;width:{hi - lo}%"></span>{/if}
                        </div>
                      {/if}
                      {#if r.state === "needs_evidence"}<span class="small block">{@render protectWords(t.barUnknown)}</span>{/if}
                      {#if r.state === "no_composite"}<span class="small block">{r.reason || t.noCompositeAmbiguous}</span>{/if}
                    </td>
                    <td data-label={t.colParts}>
                      <ul class="parts">
                        <li class:wrap-w={r.wUndefined}>W {r.wUndefined ? t.undefinedW : partText(r.W)}</li>
                        <li>T {partText(r.T)}</li>
                        <li>F {partText(r.F)}</li>
                      </ul>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          {#if rows.length > INITIAL_ROWS}
            <button type="button" class="btn btn-2 btn-sm mt" aria-expanded={showAll} data-testid="scout-more" onclick={() => (showAll = !showAll)}>
              {showAll ? t.showFewer : fill(t.showAll, { n: rows.length })}
            </button>
          {/if}
        {/if}
      </section>

      <details class="weights" data-testid="scout-weights">
        <summary>{t.adjustWeights}</summary>
        <div class="weights-body">
          <div class="weights-head"><h2 id="sc-ctl-h">{t.controlsTitle}</h2><span class="weights-meta">{t.controlsMeta}</span></div>
          <form class="form" onsubmit={(e) => { e.preventDefault(); if (sumValid) void apply(); }} novalidate>
            {#each [["W", t.wLabel, t.wHint], ["T", t.tLabel, t.tHint], ["F", t.fLabel, t.fHint]] as [key, label, hint] (key)}
              {@const k = key as "W" | "T" | "F"}
              <div class="field">
                <label for="w-{k}">{label}</label>
                <input id="w-{k}" type="text" inputmode="decimal" autocomplete="off" bind:value={weights[k]} aria-invalid={!weightOk(weights[k])} aria-describedby="wh-{k}" data-testid="weight-{k}" />
                <p class="small" id="wh-{k}">{hint}</p>
                {#if !weightOk(weights[k])}<p class="field-msg"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{t.weightBad}</p>{/if}
              </div>
            {/each}
            <p class="sum" class:bad={allOk && !sumValid} role="status" data-testid="weight-sum">
              <b>{t.sum}: {sumText}</b>
              {#if allOk}<span>{sumValid ? t.sumOk : fill(t.sumBad, { s: sumText })}</span>{/if}
            </p>
            <div class="field">
              <label for="sc-target">{t.targetLabel}</label>
              <input id="sc-target" type="date" bind:value={targetDate} aria-describedby="sc-target-h" />
              <p class="small" id="sc-target-h">{t.targetHint}</p>
            </div>
            {#each errors as e}
              <p class="field-msg" role="alert" data-testid="scout-error"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{e.field ? `${e.field}: ` : ""}{e.message}</p>
            {/each}
            <div class="acts">
              <button type="submit" class="btn" disabled={busy || !sumValid}>{busy ? t.applying : t.apply}</button>
              <button type="button" class="btn btn-2" disabled={busy} onclick={reset}>{t.reset}</button>
            </div>
            {#if applied}<p class="small">{fill(t.lastRun, { w: applied.W, t: applied.T, f: applied.F })}</p>{/if}
          </form>
        </div>
      </details>
    </div>

    <details class="more basis mt">
      <summary>{t.basisTitle}</summary>
      <ul class="basislist">
        <li>{t.basisW}</li>
        <li>{t.basisSum}</li>
        <li>{t.basisTie}</li>
      </ul>
      {#if view}
        <p class="small">{t.edition}: <code>{view.edition.id}</code>. {t.asOf}: <code>{view.edition.asOf}</code>. <span class="keep">{t.weightsLogged}</span>: <code>{applied ? `${applied.W} / ${applied.T} / ${applied.F}` : `${DEFAULTS.W} / ${DEFAULTS.T} / ${DEFAULTS.F}`}</code></p>
        {#if view.sources.length === 0}
          <p class="small">{t.noSources}</p>
        {:else}
          <div class="twrap">
            <table>
              <thead><tr><th scope="col"><span class="keep">{t.sourceHead}</span></th><th scope="col">{t.locatorHead}</th><th scope="col">SHA-256</th></tr></thead>
              <tbody>
                {#each view.sources as s (s.sourceId + s.locator)}
                  <tr><td><SourceCell source={s} /></td><td lang="en">{s.locator}</td><td class="hash">{s.sha256}</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      {/if}
    </details>
  {/if}
{/if}

<style>
  .twrap { overflow-x: auto; }
  .g3-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); margin-top: var(--s5); align-items: start; }
  .invariant { display: flex; gap: var(--s2); align-items: flex-start; max-width: 80ch; padding: 8px 12px; border: 1px solid var(--ctl); border-radius: var(--r-control); background: var(--surface); color: var(--ink); font-size: var(--t-md); font-weight: 600; }
  .notice { margin-top: var(--s4); display: flex; gap: var(--s2); align-items: flex-start; padding: 8px 12px; border: 1px solid var(--amber-line); background: var(--amber-bg); color: var(--amber); border-radius: var(--r-control); font-weight: 700; font-size: var(--t-md); max-width: 80ch; }
  .form { display: grid; gap: var(--s3); }
  .field { display: grid; gap: 4px; }
  .field label { font-size: var(--t-md); font-weight: 700; color: var(--head); }
  .field input[type="text"], .field input[type="date"] { width: 100%; max-width: 220px; font-variant-numeric: tabular-nums; }
  .field-msg { font-size: var(--t-md); }
  .sum { display: flex; flex-wrap: wrap; gap: 2px var(--s3); align-items: baseline; padding: 8px 12px; border: 1px solid var(--green); background: var(--green-bg); color: var(--green); border-radius: var(--r-control); font-size: var(--t-md); }
  .sum.bad { border-color: var(--red); background: var(--red-bg); color: var(--red); }
  .acts { display: flex; flex-wrap: wrap; gap: var(--s2); }
  .small { font-size: var(--t-md); }
  .block { display: block; }
  .weights { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-panel); }
  .weights > summary { min-height: 44px; padding: var(--s3) var(--s4); font-size: var(--t-md); font-weight: 700; color: var(--head); cursor: pointer; }
  .weights > summary:hover { background: var(--surface-2); }
  .weights > summary:focus-visible { outline: 2px solid var(--link); outline-offset: -2px; }
  .weights[open] > summary { border-bottom: 1px solid var(--line); }
  .weights-body { display: grid; gap: var(--s3); padding: var(--s4); }
  .weights-head { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s3); align-items: baseline; justify-content: space-between; }
  .weights-head h2 { margin: 0; font-size: var(--t-lg); color: var(--head); }
  .weights-meta { color: var(--muted); font-size: var(--t-md); }
  .rows th { text-align: left; }
  .rows th.num, .rows td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .rows td.num .bar { margin-left: auto; }
  .rows td { min-width: 0; }
  @media (min-width: 641px) {
    .rows td:first-child { min-width: 7.5rem; }
  }
  .rows .small.block { text-wrap: balance; }
  .status { display: inline-flex; align-items: center; gap: 4px; margin-top: 2px; font-size: var(--t-md); font-weight: 600; line-height: 1.4; color: var(--ink-2); }
  .status .icon { width: 16px; height: 16px; flex: none; }
  .st-ok { color: var(--green); }
  .st-gap { color: var(--amber); }
  .st-none { color: var(--red); }
  .bar { position: relative; height: 10px; margin-top: 6px; background: var(--neutral-bg); border-radius: 2px; min-width: 96px; max-width: 220px; overflow: hidden; }
  .bar .fill { position: absolute; left: 0; top: 0; bottom: 0; background: var(--bar); }
  .bar .unk { position: absolute; top: 0; bottom: 0; border: 1px solid var(--amber-line); background: repeating-linear-gradient(135deg, var(--amber-line) 0 2px, var(--amber-bg) 2px 6px); }
  .parts li { padding: 1px 0; white-space: nowrap; }
  .parts li.wrap-w { white-space: normal; }
  .name-end { display: inline-block; max-width: 100%; }
  .keep { white-space: nowrap; }
  .basislist { display: grid; gap: var(--s2); margin-top: var(--s2); max-width: 80ch; font-size: var(--t-md); color: var(--ink-2); list-style: disc; padding-left: var(--s5); }
  .basis code { font-size: var(--t-xs); }

  @media (max-width: 640px) {
    .rows thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr, .rows td { display: block; width: 100%; }
    .rows tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
    .rows td { border: 0; padding: 4px var(--s4); }
    .rows td.num { text-align: left; }
    .rows td.num .bar { margin-left: 0; }
    .rows td::before { content: attr(data-label); display: block; font-size: var(--t-md); font-weight: 600; color: var(--muted); }
  }
</style>
