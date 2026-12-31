<script lang="ts">
  import SourceCell from "../SourceCell.svelte";
  import PageHeader from "../../PageHeader.svelte";
  import { papersHash, tr } from "../../../lib/state.svelte.ts";
  import type { ProjectedRow } from "../../../lib/g3/index.ts";
  import type { ViewProps } from "./ModuleHost.svelte";

  let { model, lang, drugId, onaction }: ViewProps = $props();

  const S = {
    en: {
      title: "Decision Studio",
      lede: "Estimate revenue, costs and break-even using your own assumptions. The results are illustrative and do not constitute financial advice.",
      privateNote: "Your assumptions stay on this computer. They are not sent over the network or shared.",
      private: "Private assumptions",
      back: "Back to the dossier",
      kinds: { base: "Base", downside: "Downside", delayed: "Delayed launch" } as Record<string, string>,
      version: "Version {v}",
      assumptions: "Assumptions",
      results: "Results",
      currency: "Currency",
      periodStart: "Period start",
      periodEnd: "Period end",
      unit: "Unit",
      sellingMonths: "Selling months",
      unitsPerMonth: "Units per month",
      unitPrice: "Price per unit",
      unitVariableCost: "Variable cost per unit",
      fixedCost: "Fixed cost for the period",
      investment: "Investment",
      units: "Units sold",
      revenue: "Revenue",
      contribution: "Contribution",
      net: "Net after investment",
      roi: "Simple ROI",
      breakEven: "Break-even units",
      fUnits: "Units per month x selling months",
      fRevenue: "Units x price per unit",
      fContribution: "Revenue minus variable cost x units",
      fNet: "Contribution minus fixed cost minus investment",
      fRoi: "Net after investment divided by investment",
      fBreakEven: "(Fixed cost + investment) divided by unit contribution, rounded up",
      editInputs: "Edit scenario inputs",
      editScenario: "Scenario to edit",
      calculate: "Calculate",
      calculateAndSave: "Calculate and save on this device",
      calculating: "Calculating",
      copy: "Copy scenario",
      copied: "Copied as {id}. The copy keeps its own version and assumptions.",
      blocked: "Blocked",
      blockedBody: "No result is shown until the inputs are complete.",
      roiUndefined: "Undefined (investment is zero)",
      breakEvenUnreachable: "Unreachable (contribution per unit is not positive)",
      unknown: "Unknown",
      edited: "Edited, not yet calculated",
      compareTitle: "Scenario comparison",
      compareMeta: "Same figures as above, as a table",
      colMeasure: "Measure",
      empty: "No scenarios have been saved for this drug.",
      start: "Start your first scenario",
      entry: "Enter every field. Use the same currency for all amounts. Enter 0 if an amount is zero.",
      pendingResults: "Results will appear after you calculate.",
      saved: "Scenario calculated and saved on this device.",
      proposal: "Prepare investment proposal",
      search: "Find a drug",
      ineligible: "This drug is not in the installed dossier pack. Select a drug from the dossier search.",
      saveError: "Could not save the scenario on this device. Check that local storage is available and try again.",
      unitHint: "For example, pack or dose",
      fieldError: "Check this value",
      statusUnavailable: "This view is unavailable for this edition. Nothing is shown.",
      statusIncompatible: "The installed edition is not compatible with the base pack, so the view stays closed.",
      statusPartial: "Only part of this view is available for this edition.",
      noReader: "The Studio reader is not installed in this build. Nothing is shown, so nothing here can be mistaken for a result.",
      failed: "Decision Studio could not be read.",
      loading: "Loading Decision Studio",
      synthetic: "Synthetic example inputs",
      edition: "Edition",
      asOf: "As of",
      sourceHead: "Source",
      locatorHead: "Locator",
      sourcesTitle: "Edition and sources",
      noSources: "No source is listed for this view.",
      noDrug: "Decision Studio compares scenarios for one drug. Open a dossier and choose Decision Studio.",
    },
    th: {
      title: "สตูดิโอตัดสินใจ",
      lede: "ประมาณรายได้ ต้นทุน และจุดคุ้มทุนจากสมมติฐานของคุณ ผลคำนวณใช้ประกอบการพิจารณาเท่านั้น และไม่ใช่คำแนะนำทางการเงิน",
      privateNote: "สมมติฐานของคุณอยู่ในเครื่องนี้ ไม่ส่งออกผ่านเครือข่ายและไม่แบ่งปัน",
      private: "สมมติฐานส่วนตัว",
      back: "กลับไปแฟ้มข้อมูลยา",
      kinds: { base: "พื้นฐาน", downside: "กรณีแย่", delayed: "เปิดตัวล่าช้า" } as Record<string, string>,
      version: "เวอร์ชัน {v}",
      assumptions: "สมมติฐาน",
      results: "ผลลัพธ์",
      currency: "สกุลเงิน",
      periodStart: "เริ่มช่วงเวลา",
      periodEnd: "สิ้นสุดช่วงเวลา",
      unit: "หน่วย",
      sellingMonths: "จำนวนเดือนที่ขาย",
      unitsPerMonth: "จำนวนหน่วยต่อเดือน",
      unitPrice: "ราคาต่อหน่วย",
      unitVariableCost: "ต้นทุนผันแปรต่อหน่วย",
      fixedCost: "ต้นทุนคงที่ของช่วงเวลา",
      investment: "เงินลงทุน",
      units: "จำนวนหน่วยที่ขาย",
      revenue: "รายได้",
      contribution: "ส่วนเกินหลังต้นทุนผันแปร",
      net: "ผลสุทธิหลังหักเงินลงทุน",
      roi: "ผลตอบแทนการลงทุนอย่างง่าย (ROI)",
      breakEven: "จำนวนหน่วยที่คุ้มทุน",
      fUnits: "หน่วยต่อเดือน x จำนวนเดือนที่ขาย",
      fRevenue: "จำนวนหน่วย x ราคาต่อหน่วย",
      fContribution: "รายได้ ลบ ต้นทุนผันแปรต่อหน่วย x จำนวนหน่วย",
      fNet: "ส่วนเกินหลังต้นทุนผันแปร ลบ ต้นทุนคงที่ ลบ เงินลงทุน",
      fRoi: "ผลสุทธิหลังหักเงินลงทุน หารด้วยเงินลงทุน",
      fBreakEven: "(ต้นทุนคงที่ + เงินลงทุน) หารด้วยส่วนเกินต่อหน่วย ปัดขึ้น",
      editInputs: "แก้ไขข้อมูลสมมติฐาน",
      editScenario: "สถานการณ์ที่จะแก้ไข",
      calculate: "คำนวณ",
      calculateAndSave: "คำนวณและบันทึกในเครื่องนี้",
      calculating: "กำลังคำนวณ",
      copy: "คัดลอกสถานการณ์",
      copied: "คัดลอกเป็น {id} แล้ว สำเนามีเวอร์ชันและสมมติฐานของตัวเอง",
      blocked: "ถูกบล็อก",
      blockedBody: "จะไม่แสดงผลลัพธ์จนกว่าจะกรอกข้อมูลครบ",
      roiUndefined: "นิยามไม่ได้ (เงินลงทุนเป็นศูนย์)",
      breakEvenUnreachable: "ไปไม่ถึง (ส่วนเกินต่อหน่วยไม่เป็นบวก)",
      unknown: "ไม่ทราบ",
      edited: "แก้ไขแล้ว ยังไม่ได้คำนวณ",
      compareTitle: "เปรียบเทียบสถานการณ์",
      compareMeta: "ตัวเลขชุดเดียวกับด้านบน ในรูปตาราง",
      colMeasure: "ตัวชี้วัด",
      empty: "ยังไม่มีสถานการณ์ที่บันทึกสำหรับยานี้",
      start: "เริ่มสถานการณ์แรก",
      entry: "กรอกข้อมูลทุกช่อง ใช้สกุลเงินเดียวกันทุกยอด และกรอก 0 หากยอดเป็นศูนย์",
      pendingResults: "ผลลัพธ์จะแสดงหลังคำนวณ",
      saved: "คำนวณและบันทึกสถานการณ์ในเครื่องนี้แล้ว",
      proposal: "จัดทำข้อเสนอการลงทุน",
      search: "ค้นหายา",
      ineligible: "ไม่พบยานี้ในชุดแฟ้มข้อมูลที่ติดตั้ง กรุณาเลือกยาจากหน้าค้นหาแฟ้มข้อมูล",
      saveError: "บันทึกสถานการณ์ในเครื่องนี้ไม่ได้ กรุณาตรวจว่าพื้นที่จัดเก็บในเบราว์เซอร์พร้อมใช้งาน แล้วลองอีกครั้ง",
      unitHint: "เช่น กล่อง หรือโดส",
      fieldError: "ตรวจค่านี้",
      statusUnavailable: "มุมมองนี้ไม่พร้อมใช้งานสำหรับรุ่นข้อมูลนี้ จึงไม่แสดงข้อมูล",
      statusIncompatible: "รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก มุมมองนี้จึงปิดไว้",
      statusPartial: "มุมมองนี้พร้อมใช้งานเพียงบางส่วนสำหรับรุ่นข้อมูลนี้",
      noReader: "รุ่นนี้ยังไม่ได้ติดตั้งตัวอ่านสตูดิโอตัดสินใจ จึงไม่แสดงข้อมูล และไม่มีสิ่งใดที่จะถูกเข้าใจผิดว่าเป็นผลลัพธ์",
      failed: "ไม่สามารถอ่านสตูดิโอตัดสินใจได้",
      loading: "กำลังโหลดสตูดิโอตัดสินใจ",
      synthetic: "ข้อมูลนำเข้าตัวอย่างสมมติ",
      edition: "รุ่น",
      asOf: "ข้อมูล ณ วันที่",
      sourceHead: "แหล่งที่มา",
      locatorHead: "ตำแหน่งอ้างอิง",
      sourcesTitle: "รุ่นข้อมูลและแหล่งที่มา",
      noSources: "ไม่มีแหล่งที่มาที่ระบุสำหรับมุมมองนี้",
      noDrug: "สตูดิโอตัดสินใจเปรียบเทียบสถานการณ์ของยาหนึ่งรายการ เปิดแฟ้มข้อมูลยาแล้วเลือกสตูดิโอตัดสินใจ",
    },
  };
  const t = $derived(S[lang]);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));

  const INPUTS = ["unitsPerMonth", "sellingMonths", "unitPrice", "unitVariableCost", "fixedCost", "investment"] as const;
  type InputKey = (typeof INPUTS)[number];
  interface Result {
    units: unknown;
    revenue: unknown;
    contribution: unknown;
    net: unknown;
    roi: unknown;
    breakEven: unknown;
    roiState: string;
    breakEvenState: string;
    blocked: boolean;
    blockReason: string;
  }
  interface Scenario {
    id: string;
    version: number;
    kind: string;
    currency: string;
    periodStart: string;
    periodEnd: string;
    unit: string;
    values: Record<InputKey, string>;
    result: Result;
    draft: boolean;
  }

  // Projection only: the reader computes every figure. Values are shown as received.
  const str = (v: unknown) => (typeof v === "number" ? String(v) : typeof v === "string" ? v : "");
  const pick = (o: Record<string, unknown>, ...keys: string[]) => keys.map((k) => o[k]).find((v) => v !== undefined);
  function toScenario(r: ProjectedRow): Scenario {
    const res = ((r.result ?? r.outputs ?? r) as Record<string, unknown>) ?? {};
    return {
      id: r.id,
      version: typeof r.version === "number" ? r.version : 1,
      kind: str(r.kind) || r.id,
      currency: str(r.currency),
      periodStart: str(r.periodStart),
      periodEnd: str(r.periodEnd),
      unit: str(r.unit),
      values: Object.fromEntries(INPUTS.map((k) => [k, str(r[k])])) as Record<InputKey, string>,
      draft: r.draft === true,
      result: {
        units: pick(res, "units"),
        revenue: pick(res, "revenue"),
        contribution: pick(res, "contribution"),
        net: pick(res, "netAfterInvestment", "net_after_investment"),
        roi: pick(res, "simpleRoi", "simple_roi"),
        breakEven: pick(res, "breakEvenUnits", "break_even_units"),
        roiState: str(pick(res, "roiState", "roi_state")),
        breakEvenState: str(pick(res, "breakEvenState", "break_even_state")),
        blocked: res.status === "blocked" || res.blocked === true,
        blockReason: str(pick(res, "blockReason", "block_reason", "reason")),
      },
    };
  }

  const view = $derived(model.status === "ready" ? model.view : null);
  const scenarios = $derived(view?.rows.map(toScenario) ?? []);
  const canStart = $derived(Boolean(drugId && view && view.status !== "incompatible" && scenarios.length === 0));
  const hasSaved = $derived(scenarios.some((s) => !s.draft && !s.result.blocked));
  const blank = toScenario({ id: "new-scenario", kind: "base", result: { blocked: true } });
  const active = $derived(scenarios.find((s) => s.id === selectedId) ?? scenarios[0] ?? (canStart ? blank : undefined));

  type Field = InputKey | "currency" | "periodStart" | "periodEnd" | "unit";
  const fields: Field[] = ["currency", "unit", "periodStart", "periodEnd", ...INPUTS];
  let drafts = $state<Record<string, Partial<Record<Field, string>>>>({});
  let selectedId = $state("");
  let editorOpen = $state(false);
  let busyId = $state("");
  let errors = $state<{ field: string; rowId: string; message: string }[]>([]);
  let notice = $state("");
  let savedId = $state("");
  const draft = (s: Scenario, k: Field) => drafts[s.id]?.[k] ?? (k in s.values ? s.values[k as InputKey] : (s as unknown as Record<string, string>)[k]);
  const dirty = (s: Scenario) => Object.keys(drafts[s.id] ?? {}).length > 0;
  function setDraft(s: Scenario, k: Field, v: string) {
    errors = errors.filter((e) => e.rowId !== s.id || e.field !== k);
    drafts[s.id] = { ...(drafts[s.id] ?? {}), [k]: v };
  }
  const errorsFor = (s: Scenario, k: string) => errors.filter((e) => e.rowId === s.id && e.field === k);
  const generalErrors = (s: Scenario) => errors.filter((e) => e.rowId === s.id && !fields.includes(e.field as Field));

  async function calculate(s: Scenario) {
    if (busyId) return;
    const creating = s === blank;
    const id = creating ? `scenario-${crypto.randomUUID()}` : s.id;
    const inputs = Object.fromEntries(fields.map((key) => [key, draft(s, key).trim()]));
    busyId = s.id;
    errors = errors.filter((e) => e.rowId !== s.id);
    notice = "";
    try {
      if (creating) {
        for (const field of fields) {
          if (!inputs[field]) errors.push({ field, rowId: s.id, message: t.fieldError });
        }
        if (errors.length) return;
      }
      const payload = creating
        ? { inputs: { ...inputs, id, kind: "base", version: 1,
          sellingMonths: /^\d+$/.test(inputs.sellingMonths) ? Number(inputs.sellingMonths) : inputs.sellingMonths,
          unitsPerMonth: /^\d+$/.test(inputs.unitsPerMonth) ? Number(inputs.unitsPerMonth) : inputs.unitsPerMonth } }
        : { scenarioId: s.id, version: s.version, inputs };
      const result = await onaction({ action: "calculate", module: "studio", payload: { drugId, save: true, ...payload } });
      if (result.ok) {
        delete drafts[s.id];
        selectedId = id;
        if (creating) savedId = id;
      } else {
        errors = [...errors, ...result.errors.map((error) => ({
          rowId: s.id,
          field: error.field,
          message: error.code === "ineligible_identity" ? t.ineligible
            : creating && error.code === "invalid_scenario" && lang === "th" ? t.fieldError
            : error.message,
        }))];
      }
    } catch {
      errors = [...errors, { field: "", rowId: s.id, message: t.saveError }];
    } finally {
      busyId = "";
    }
  }

  async function copy(s: Scenario) {
    if (busyId) return;
    busyId = s.id;
    errors = errors.filter((e) => e.rowId !== s.id);
    notice = "";
    try {
      const result = await onaction({ action: "copy", module: "studio", payload: { drugId: drugId || undefined, scenarioId: s.id } });
      if (result.ok) {
        const data = result.data as { id?: string } | null;
        if (data?.id) selectedId = data.id;
        notice = fill(t.copied, { id: data?.id ?? "" });
      } else {
        errors = [...errors, ...result.errors];
      }
    } catch (error) {
      errors = [...errors, { field: "", rowId: s.id, message: error instanceof Error ? error.message : String(error) }];
    } finally {
      busyId = "";
    }
  }

  // Display formatting only.
  const locale = $derived(lang === "th" ? "th-TH-u-nu-latn" : "en-US");
  function money(v: unknown, currency: string): string {
    const n = Number(v);
    if (v === undefined || v === null || v === "" || !Number.isFinite(n)) return t.unknown;
    const body = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(Math.abs(n));
    return `${n < 0 ? "−" : ""}${body} ${currency}`;
  }
  function whole(v: unknown): string {
    const n = Number(v);
    return v === undefined || v === null || v === "" || !Number.isFinite(n) ? t.unknown : new Intl.NumberFormat(locale).format(n);
  }
  function percent(v: unknown): string {
    const n = Number(v);
    if (v === undefined || v === null || v === "" || !Number.isFinite(n)) return t.unknown;
    return `${n < 0 ? "−" : ""}${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(Math.abs(n) * 100)}%`;
  }
  const roiText = (s: Scenario) => (s.result.roiState === "undefined" ? t.roiUndefined : percent(s.result.roi));
  const beText = (s: Scenario) => (s.result.breakEvenState === "unreachable" ? t.breakEvenUnreachable : whole(s.result.breakEven));

  const labels: Record<InputKey, () => string> = {
    unitsPerMonth: () => t.unitsPerMonth,
    sellingMonths: () => t.sellingMonths,
    unitPrice: () => t.unitPrice,
    unitVariableCost: () => t.unitVariableCost,
    fixedCost: () => t.fixedCost,
    investment: () => t.investment,
  };
  const measures = $derived([
    { key: "units", label: t.units, formula: t.fUnits, text: (s: Scenario) => whole(s.result.units) },
    { key: "revenue", label: t.revenue, formula: t.fRevenue, text: (s: Scenario) => money(s.result.revenue, s.currency) },
    { key: "contribution", label: t.contribution, formula: t.fContribution, text: (s: Scenario) => money(s.result.contribution, s.currency) },
    { key: "net", label: t.net, formula: t.fNet, text: (s: Scenario) => money(s.result.net, s.currency) },
    { key: "roi", label: t.roi, formula: t.fRoi, text: roiText },
    { key: "breakEven", label: t.breakEven, formula: t.fBreakEven, text: beText },
  ]);
  const kindName = (s: Scenario) => t.kinds[s.kind] ?? s.kind;

  $effect(() => {
    document.title = `${t.title} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });
</script>

<PageHeader title={t.title}>{#snippet pretitle()}<p>{tr("railWorkspace")}</p>{/snippet}</PageHeader>
<p class="lede mt">{t.lede}</p>
<p class="chips" data-testid="studio-status">
  <span class="chip chip-navy"><svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg>{t.private}</span>
  {#if view?.rows.some((r) => r.synthetic)}<span class="chip">{t.synthetic}</span>{/if}
</p>
<p class="small mt">{t.privateNote}</p>
{#if drugId}<p class="small mt"><a href={`#/drug/${encodeURIComponent(drugId)}`}>{t.back}</a></p>{/if}

{#if model.status === "loading"}
  <div class="state" role="status"><h2>{t.loading}</h2></div>
{:else if model.status === "unavailable"}
  <div class="state" role="alert" data-testid="studio-unavailable">
    <p>{model.reason === "no-reader" ? t.noReader : `${t.failed} ${model.message}`}</p>
    <p><a href="#/">{t.search}</a></p>
  </div>
{:else}
  {#if view && view.status !== "available" && !canStart}
    <p class="notice" role="status">
      <svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>
      {view.status === "unavailable" ? t.statusUnavailable : view.status === "incompatible" ? t.statusIncompatible : t.statusPartial}
    </p>
  {/if}

  {#if notice}<p class="ok mt" role="status" data-testid="studio-copied"><svg class="icon" aria-hidden="true"><use href="#i-check" /></svg>{notice}</p>{/if}

  {#if !drugId}
    <p class="empty" data-testid="studio-nodrug">{t.noDrug} <a href="#/">{t.search}</a></p>
  {:else if canStart || view?.status === "available" || view?.status === "partial"}
    {#if hasSaved}
      <p class="mt" data-testid="paper-links">
        {#if savedId && scenarios.some((s) => s.id === savedId)}<span role="status">{t.saved} </span>{/if}
        <a href={papersHash("proposal", drugId)}>{t.proposal}</a>
      </p>
    {/if}
    {#if canStart}<p class="mt">{t.empty}</p>{/if}
    {#if scenarios.length > 1}
    <section class="panel mt cmp" aria-labelledby="cmp-h">
      <div class="panel-head"><h2 id="cmp-h">{t.compareTitle}</h2><span class="panel-meta">{t.compareMeta}</span></div>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="twrap" tabindex="0" role="region" aria-labelledby="cmp-h">
        <table data-testid="studio-compare">
          <caption class="sr-only">{t.compareTitle}</caption>
          <thead>
            <tr>
              <th scope="col">{t.colMeasure}</th>
              {#each scenarios as s (s.id)}<th scope="col" class="c-num">{kindName(s)}</th>{/each}
            </tr>
          </thead>
          <tbody>
            {#each measures as m (m.key)}
              <tr>
                <th scope="row">{m.label}</th>
                {#each scenarios as s (s.id)}<td class="c-num">{s.result.blocked || errors.some((e) => e.rowId === s.id) ? t.blocked : m.text(s)}</td>{/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
    {/if}

    {#if active}
      {@const s = active}
      {@const creating = s === blank}
      <details class="editor mt" data-testid="studio-editor" bind:open={editorOpen}>
        <summary data-testid="studio-edit-action">{creating ? t.start : t.editInputs}</summary>
        <div class="editor-body">
          {#if scenarios.length > 1}
          <div class="field sel-field">
            <label for="edit-scenario">{t.editScenario}</label>
            <select id="edit-scenario" data-testid="studio-scenario-select" value={s.id} onchange={(e) => (selectedId = e.currentTarget.value)}>
              {#each scenarios as opt (opt.id)}
                <option value={opt.id}>{kindName(opt)} ({fill(t.version, { v: opt.version })})</option>
              {/each}
            </select>
          </div>
          {/if}
          <section class="panel" aria-labelledby="sc-{s.id}" data-testid="scenario-{s.id}">
            <div class="panel-head">
              <h2 id="sc-{s.id}">{kindName(s)}</h2>
              {#if !creating}<span class="panel-meta">{fill(t.version, { v: s.version })}, {s.currency}</span>{/if}
            </div>
            <div class="panel-body body">
              <form class="assump" onsubmit={(e) => { e.preventDefault(); void calculate(s); }} novalidate>
                <h3>{t.assumptions}</h3>
                {#if creating}<p class="small">{t.entry}</p>{/if}
                <div class="pair">
                  <div class="field">
                    <label for="{s.id}-cur">{t.currency}</label>
                    <input id="{s.id}-cur" type="text" maxlength="3" disabled={busyId !== ""} value={draft(s, "currency")} oninput={(e) => setDraft(s, "currency", e.currentTarget.value.toUpperCase())} aria-invalid={errorsFor(s, "currency").length > 0} />
                  </div>
                  <div class="field">
                    {#if creating}
                      <label for="{s.id}-unit">{t.unit}</label>
                      <input id="{s.id}-unit" type="text" placeholder={t.unitHint} value={draft(s, "unit")} oninput={(e) => setDraft(s, "unit", e.currentTarget.value)} aria-invalid={errorsFor(s, "unit").length > 0} disabled={busyId !== ""} />
                    {:else}
                      <span class="lab">{t.unit}</span>
                      <span class="ro" lang="en">{s.unit || "-"}</span>
                    {/if}
                  </div>
                </div>
                <div class="pair">
                  <div class="field">
                    <label for="{s.id}-ps">{t.periodStart}</label>
                    <input id="{s.id}-ps" type="date" disabled={busyId !== ""} aria-invalid={errorsFor(s, "periodStart").length > 0} value={draft(s, "periodStart")} oninput={(e) => setDraft(s, "periodStart", e.currentTarget.value)} />
                  </div>
                  <div class="field">
                    <label for="{s.id}-pe">{t.periodEnd}</label>
                    <input id="{s.id}-pe" type="date" disabled={busyId !== ""} aria-invalid={errorsFor(s, "periodEnd").length > 0} value={draft(s, "periodEnd")} oninput={(e) => setDraft(s, "periodEnd", e.currentTarget.value)} />
                  </div>
                </div>
                <div class="pair">
                  {#each INPUTS as k (k)}
                    <div class="field">
                      <label for="{s.id}-{k}">{labels[k]()}</label>
                      <input id="{s.id}-{k}" type="text" inputmode="decimal" disabled={busyId !== ""} autocomplete="off" value={draft(s, k)} oninput={(e) => setDraft(s, k, e.currentTarget.value)} aria-invalid={errorsFor(s, k).length > 0} aria-describedby={errorsFor(s, k).length ? `${s.id}-${k}-e` : undefined} data-testid="{s.id}-{k}" />
                      {#each errorsFor(s, k) as e}<p class="field-msg" id="{s.id}-{k}-e" role="alert"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{e.message}</p>{/each}
                    </div>
                  {/each}
                </div>
                {#each [["currency", t.currency], ["unit", t.unit], ["periodStart", t.periodStart], ["periodEnd", t.periodEnd]] as [key, label] (key)}
                  {#each errorsFor(s, key) as e}<p class="field-msg" role="alert">{label} ({e.message})</p>{/each}
                {/each}
                {#each generalErrors(s) as e}<p class="field-msg" role="alert" data-testid="studio-error"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{e.field ? `${e.field}: ` : ""}{e.message}</p>{/each}
                <div class="acts">
                  <button type="submit" class="btn" disabled={busyId !== ""}>{busyId === s.id ? t.calculating : creating ? t.calculateAndSave : t.calculate}</button>
                  {#if !creating}<button type="button" class="btn btn-2" disabled={busyId !== ""} onclick={() => copy(s)}>{t.copy}</button>{/if}
                </div>
                {#if !creating && dirty(s)}<p class="small" role="status">{t.edited}</p>{/if}
              </form>

              <div class="out">
                <h3>{t.results}</h3>
                {#if creating}
                  <p class="small">{t.pendingResults}</p>
                {:else if s.result.blocked || errors.some((e) => e.rowId === s.id)}
                  <p class="tag st-gap block"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{t.blocked}</p>
                  <p class="small">{s.result.blockReason || t.blockedBody}</p>
                {:else}
                  <dl class="facts compact">
                    {#each measures as m (m.key)}
                      <div class="row" data-testid="{s.id}-{m.key}">
                        <dt>{m.label}<small>{m.formula}</small></dt>
                        <dd class:soft={m.key === "roi" && s.result.roiState === "undefined" || m.key === "breakEven" && s.result.breakEvenState === "unreachable"}>{m.text(s)}</dd>
                      </div>
                    {/each}
                  </dl>
                {/if}
              </div>
            </div>
          </section>
        </div>
      </details>
    {/if}

    {#if view}
      <details class="more mt">
        <summary>{t.sourcesTitle}</summary>
        <p class="small">{t.edition}: <code>{view.edition.id}</code>. {t.asOf}: <code>{view.edition.asOf}</code></p>
        {#if view.sources.length === 0}
          <p class="small">{t.noSources}</p>
        {:else}
          <div class="twrap">
            <table>
              <thead><tr><th scope="col">{t.sourceHead}</th><th scope="col">{t.locatorHead}</th><th scope="col">SHA-256</th></tr></thead>
              <tbody>
                {#each view.sources as src (src.sourceId + src.locator)}
                  <tr><td><SourceCell source={src} /></td><td lang="en">{src.locator}</td><td class="hash">{src.sha256}</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      </details>
    {/if}
  {:else}
    <p class="mt"><a href="#/">{t.search}</a></p>
  {/if}
{/if}

<style>
  .twrap { overflow-x: auto; max-width: 100%; -webkit-overflow-scrolling: touch; }
  .chips { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); margin: var(--s3) 0 0; }
  .chips .chip { font-size: var(--t-md); }
  .chips .chip .icon { width: 16px; height: 16px; }
  .small { font-size: var(--t-md); line-height: 1.5; }
  .cmp { margin-top: var(--s5); }
  .cmp table { width: 100%; border-collapse: collapse; }
  .cmp th, .cmp td { font-size: var(--t-md); }
  .cmp th.c-num, .cmp td.c-num { text-align: right; font-variant-numeric: tabular-nums lining-nums; }
  .cmp th[scope="row"] { font-size: var(--t-md); font-weight: 600; color: var(--ink-2); padding: 10px; border-bottom: 1px solid var(--line); padding-left: var(--s4); text-align: left; }
  .editor { margin-top: var(--s4); }
  .editor > summary { width: fit-content; max-width: 100%; min-height: 44px; padding: 10px var(--s4); font-size: var(--t-md); font-weight: 700; line-height: 1.4; color: var(--ink); background: var(--surface); border: 1px solid var(--ctl); border-radius: var(--r-control); cursor: pointer; list-style-position: inside; }
  .editor > summary:hover { background: var(--select); border-color: var(--link); }
  .editor[open] > summary { background: var(--select); border-color: var(--link); }
  .editor > summary:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .editor-body { display: grid; gap: var(--s4); margin-top: var(--s4); }
  .sel-field { max-width: 440px; }
  .sel-field select { width: 100%; min-height: 44px; font: inherit; font-size: var(--t-md); color: var(--ink); background: var(--surface); border: 1px solid var(--ctl); border-radius: var(--r-control); padding: 8px var(--s3); }
  .sel-field select:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--s5); align-items: start; }
  h3 { font-size: var(--t-lg); font-weight: 700; color: var(--head); margin-bottom: var(--s2); }
  .assump { display: grid; gap: var(--s3); }
  .pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s3); }
  .field { display: grid; gap: 4px; min-width: 0; }
  .field label, .field .lab { font-size: var(--t-md); font-weight: 600; color: var(--ink-2); }
  .field input { width: 100%; min-height: 44px; font-size: var(--t-md); font-variant-numeric: tabular-nums; }
  .ro { min-height: 44px; display: flex; align-items: center; font-size: var(--t-md); }
  .field-msg { font-size: var(--t-md); }
  .panel-meta { font-size: var(--t-md); }
  .acts { display: flex; flex-wrap: wrap; gap: var(--s2); }
  .acts .btn { min-height: 44px; font-size: var(--t-md); }
  .out { border-left: 1px solid var(--line); padding-left: var(--s5); }
  .facts.compact .row { grid-template-columns: minmax(0, 1fr) auto; }
  .facts.compact dt small { font-size: var(--t-md); }
  .facts.compact dd { font-size: var(--t-md); text-align: right; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
  .facts.compact dd.soft { font-weight: 600; font-size: var(--t-md); color: var(--amber); }
  .block { display: inline-flex; font-size: var(--t-md); }
  .st-gap { background: var(--amber-bg); color: var(--amber); box-shadow: inset 0 0 0 1px var(--amber-line); }
  .ok { display: flex; gap: var(--s2); align-items: flex-start; padding: 8px 12px; border: 1px solid var(--green); background: var(--green-bg); color: var(--green); border-radius: var(--r-control); font-weight: 700; font-size: var(--t-md); max-width: 80ch; }
  .notice { margin-top: var(--s4); display: flex; gap: var(--s2); align-items: flex-start; padding: 8px 12px; border: 1px solid var(--amber-line); background: var(--amber-bg); color: var(--amber); border-radius: var(--r-control); font-weight: 700; font-size: var(--t-md); max-width: 80ch; }

  @media (max-width: 760px) {
    .body { grid-template-columns: minmax(0, 1fr); }
    .out { border-left: 0; padding-left: 0; border-top: 1px solid var(--line); padding-top: var(--s4); }
  }
  @media (max-width: 560px) { .pair { grid-template-columns: minmax(0, 1fr); } }
</style>
