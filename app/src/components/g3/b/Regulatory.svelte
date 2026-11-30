<script lang="ts">
  import type { OpenTask, ProjectedRow } from "../../../lib/g3/index.ts";
  import type { ViewProps } from "../a/ModuleHost.svelte";
  import SourceDrawer, { type DrawerEntry, type RichSource } from "./SourceDrawer.svelte";
  import { formatDay } from "../../../lib/dates.ts";
  import CoverageChips, { allSources, coverageLabel } from "./CoverageChips.svelte";

  let { model, lang, drugId, onaction, territory, evidenceCutoff, release }: ViewProps = $props();

  const S = {
    en: {
      title: "Regulatory",
      lede: "What each authority has published for this drug, kept under that authority. A US draft, a Singapore registration, a Thai candidate and regional guidance are separate rows and never stand in for one another.",
      answerTitle: "How to read these rows",
      answerMeta: "Records, not conclusions",
      answerSentence: "Each row states what one authority published, with its edition and status. A row from one country says nothing about another. Thai registration and any bioequivalence waiver stay open review tasks until Thai evidence is attached.",
      boundary: "This page records published documents. It does not say what is required in any country, and it is not legal advice.",
      fixtureChip: "Fixture data (synthetic), not live coverage",
      scopedChip: "Captured sample, full coverage not measured",
      back: "Back to the dossier",
      mapTitle: "Map by authority",
      mapMeta: "Schematic, not geographic",
      mapNote: "Tiles group rows by authority. Choose a tile to highlight its row in the table below, which is the full record.",
      mapRegional: "Regional guidance",
      mapNational: "National authorities in the region",
      mapOther: "Other jurisdictions",
      tableTitle: "Regulatory records",
      tableMeta: "One row per authority document",
      colJur: "Jurisdiction and authority",
      colDoc: "Document and edition",
      colStatus: "Status",
      colForm: "Form and route",
      colReview: "Open review",
      colSource: "Source",
      form: "Form",
      route: "Route",
      edition: "Edition",
      kindPsg: "Product-specific guidance",
      kindReg: "Registration",
      kindCand: "Candidate record",
      kindRegional: "Regional guidance",
      stDraft: "Draft",
      stDraftNote: "Draft status is shown as published. It is not a final recommendation.",
      stRegistered: "Registered",
      stCandidate: "Candidate, unconfirmed",
      stRegional: "Regional guidance",
      stOther: "Status as recorded",
      thReg: "Thai registration: unresolved review task",
      thWaiver: "BE waiver: unresolved review task",
      adoption: "National adoption evidence needed",
      adoptionSub: "Regional guidance applies in a country only when that country's authority adopts it.",
      regValue: "Registration: {v}",
      waiverValue: "BE waiver: {v}",
      adoptionValue: "National adoption: {v}",
      noneOpen: "No open review",
      reviewTask: "Task",
      selected: "Selected",
      select: "Highlight {what} in the table",
      tasksTitle: "Open tasks",
      noTasks: "No open task for this view.",
      basisTitle: "Edition and sources",
      edition2: "Edition",
      asOf: "as of",
      sourceHead: "Source",
      locatorHead: "Locator",
      coverageHead: "Coverage state",
      coverageNone: "Not reported",
      refTitle: "Referral preview",
      refMeta: "Nothing is sent from this page",
      refHelp: "Preview what a referral to a regulatory reviewer would contain for this scope. The preview is a local text and is not sent anywhere.",
      refButton: "Preview referral export",
      refBlocked: "The referral preview needs the evidence date and the edition, which this read did not report.",
      refScope: "Scope",
      refCutoff: "Evidence date",
      refEdition: "Edition",
      refRows: "Rows included",
      refTasks: "Open tasks",
      refSources: "Sources",
      refNone: "None",
      refCopy: "Copy as text",
      refCopied: "Copied",
      refCopyFailed: "Copy was blocked by the browser. Select the text instead.",
      refClose: "Close preview",
      refDisclaimer: "Decision support only. Qualified counsel determines freedom to operate.",
      noSources: "No source is listed for this view.",
      sourceFor: "Source for {what}",
      noRowSource: "No source",
      empty: "No regulatory rows for this drug, territory and evidence date. Nothing is estimated.",
      statusUnavailable: "This view is unavailable for this edition. Nothing is shown.",
      statusIncompatible: "The installed edition is not compatible with the base pack, so the view stays closed.",
      statusPartial: "Only part of the regulatory evidence is available for this edition.",
      noReader: "The Regulatory reader is not installed in this build. Nothing is shown, so nothing here can be mistaken for a result.",
      failed: "Regulatory could not be read.",
      loading: "Loading Regulatory",
    },
    th: {
      title: "กฎระเบียบ",
      lede: "สิ่งที่แต่ละหน่วยงานเผยแพร่เกี่ยวกับยานี้ จัดเก็บภายใต้หน่วยงานนั้น ร่างของสหรัฐฯ การขึ้นทะเบียนของสิงคโปร์ รายการผู้สมัครของไทย และแนวทางระดับภูมิภาค เป็นแถวแยกกัน และไม่ใช้แทนกันได้",
      answerTitle: "วิธีอ่านแถวเหล่านี้",
      answerMeta: "เป็นบันทึก ไม่ใช่ข้อสรุป",
      answerSentence: "แต่ละแถวระบุสิ่งที่หน่วยงานหนึ่งเผยแพร่ พร้อมรุ่นและสถานะ แถวของประเทศหนึ่งไม่ได้บอกอะไรเกี่ยวกับอีกประเทศหนึ่ง การขึ้นทะเบียนในไทยและการยกเว้นการศึกษาชีวสมมูลยังเป็นงานตรวจสอบที่เปิดอยู่ จนกว่าจะแนบหลักฐานของไทย",
      boundary: "หน้านี้บันทึกเอกสารที่เผยแพร่ ไม่ได้บอกว่าประเทศใดกำหนดอะไร และไม่ใช่คำแนะนำทางกฎหมาย",
      fixtureChip: "ข้อมูลตัวอย่างสมมติ ไม่ใช่ความครอบคลุมจริง",
      scopedChip: "ตัวอย่างที่เก็บมา ยังไม่ได้วัดความครอบคลุมทั้งหมด",
      back: "กลับไปแฟ้มข้อมูลยา",
      mapTitle: "แผนที่ตามหน่วยงาน",
      mapMeta: "แผนผังย่อ ไม่ใช่แผนที่ภูมิศาสตร์",
      mapNote: "ช่องต่าง ๆ จัดกลุ่มแถวตามหน่วยงาน เลือกช่องเพื่อไฮไลต์แถวในตารางด้านล่าง ซึ่งเป็นบันทึกฉบับเต็ม",
      mapRegional: "แนวทางระดับภูมิภาค",
      mapNational: "หน่วยงานระดับประเทศในภูมิภาค",
      mapOther: "เขตอำนาจอื่น",
      tableTitle: "บันทึกด้านกฎระเบียบ",
      tableMeta: "หนึ่งแถวต่อหนึ่งเอกสารของหน่วยงาน",
      colJur: "เขตอำนาจและหน่วยงาน",
      colDoc: "เอกสารและรุ่น",
      colStatus: "สถานะ",
      colForm: "รูปแบบยาและทางให้ยา",
      colReview: "งานตรวจสอบที่เปิดอยู่",
      colSource: "แหล่งที่มา",
      form: "รูปแบบยา",
      route: "ทางให้ยา",
      edition: "รุ่น",
      kindPsg: "แนวทางเฉพาะผลิตภัณฑ์",
      kindReg: "การขึ้นทะเบียน",
      kindCand: "รายการผู้สมัคร",
      kindRegional: "แนวทางระดับภูมิภาค",
      stDraft: "ฉบับร่าง",
      stDraftNote: "แสดงสถานะฉบับร่างตามที่เผยแพร่ ไม่ใช่ข้อเสนอแนะฉบับสุดท้าย",
      stRegistered: "ขึ้นทะเบียนแล้ว",
      stCandidate: "ผู้สมัคร ยังไม่ยืนยัน",
      stRegional: "แนวทางระดับภูมิภาค",
      stOther: "สถานะตามที่บันทึก",
      thReg: "การขึ้นทะเบียนในไทย: งานตรวจสอบที่ยังไม่ได้ข้อสรุป",
      thWaiver: "การยกเว้นการศึกษาชีวสมมูล: งานตรวจสอบที่ยังไม่ได้ข้อสรุป",
      adoption: "ต้องมีหลักฐานการรับไปใช้ในระดับประเทศ",
      adoptionSub: "แนวทางระดับภูมิภาคใช้ในประเทศหนึ่งได้เมื่อหน่วยงานของประเทศนั้นรับไปใช้เท่านั้น",
      regValue: "การขึ้นทะเบียน: {v}",
      waiverValue: "การยกเว้นการศึกษาชีวสมมูล: {v}",
      adoptionValue: "การรับไปใช้ในระดับประเทศ: {v}",
      noneOpen: "ไม่มีงานตรวจสอบที่เปิดอยู่",
      reviewTask: "งาน",
      selected: "เลือกอยู่",
      select: "ไฮไลต์{what}ในตาราง",
      tasksTitle: "งานที่ยังเปิดอยู่",
      noTasks: "ไม่มีงานที่เปิดอยู่สำหรับมุมมองนี้",
      basisTitle: "รุ่นข้อมูลและแหล่งที่มา",
      edition2: "รุ่น",
      asOf: "ณ วันที่",
      sourceHead: "แหล่งที่มา",
      locatorHead: "ตำแหน่งอ้างอิง",
      coverageHead: "สถานะความครอบคลุม",
      coverageNone: "ไม่ได้รายงาน",
      refTitle: "ตัวอย่างการส่งต่อ",
      refMeta: "ไม่มีการส่งข้อมูลออกจากหน้านี้",
      refHelp: "ดูตัวอย่างว่าการส่งต่อไปยังผู้ตรวจด้านกฎระเบียบจะมีเนื้อหาอะไรสำหรับขอบเขตนี้ ตัวอย่างเป็นข้อความในเครื่องและไม่ได้ส่งไปที่ใด",
      refButton: "ดูตัวอย่างการส่งต่อ",
      refBlocked: "ตัวอย่างการส่งต่อต้องใช้วันที่หลักฐานและรุ่นข้อมูล ซึ่งการอ่านครั้งนี้ไม่ได้รายงานมา",
      refScope: "ขอบเขต",
      refCutoff: "วันที่หลักฐาน",
      refEdition: "รุ่นข้อมูล",
      refRows: "แถวที่รวมอยู่",
      refTasks: "งานที่ยังเปิดอยู่",
      refSources: "แหล่งข้อมูล",
      refNone: "ไม่มี",
      refCopy: "คัดลอกเป็นข้อความ",
      refCopied: "คัดลอกแล้ว",
      refCopyFailed: "เบราว์เซอร์บล็อกการคัดลอก ให้เลือกข้อความเองแทน",
      refClose: "ปิดตัวอย่าง",
      refDisclaimer: "เป็นเพียงข้อมูลสนับสนุนการตัดสินใจ ที่ปรึกษาทางกฎหมายที่มีคุณสมบัติเป็นผู้กำหนดเสรีภาพในการดำเนินการ",
      noSources: "ไม่มีแหล่งที่มาที่ระบุสำหรับมุมมองนี้",
      sourceFor: "แหล่งที่มาของ {what}",
      noRowSource: "ไม่มีแหล่งที่มา",
      empty: "ไม่มีแถวด้านกฎระเบียบสำหรับยา พื้นที่ และวันที่หลักฐานนี้ จึงไม่มีการประมาณค่า",
      statusUnavailable: "มุมมองนี้ไม่พร้อมใช้งานสำหรับรุ่นข้อมูลนี้ จึงไม่แสดงข้อมูล",
      statusIncompatible: "รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก มุมมองนี้จึงปิดไว้",
      statusPartial: "หลักฐานด้านกฎระเบียบพร้อมใช้งานเพียงบางส่วนสำหรับรุ่นข้อมูลนี้",
      noReader: "รุ่นนี้ยังไม่ได้ติดตั้งตัวอ่านข้อมูลกฎระเบียบ จึงไม่แสดงข้อมูล และไม่มีสิ่งใดที่จะถูกเข้าใจผิดว่าเป็นผลลัพธ์",
      failed: "ไม่สามารถอ่านข้อมูลกฎระเบียบได้",
      loading: "กำลังโหลดข้อมูลกฎระเบียบ",
    },
  };
  const t = $derived(S[lang]);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
  const region = (what: string) => (lang === "th" ? `ตาราง: ${what} เลื่อนไปด้านข้างได้` : `Table: ${what}. Scrolls sideways.`);
  const day = (v: string) => formatDay(v, lang);
  const str = (v: unknown) => (typeof v === "string" ? v : "");

  const COUNTRY: Record<string, { en: string; th: string }> = {
    US: { en: "United States", th: "สหรัฐอเมริกา" },
    TH: { en: "Thailand", th: "ไทย" },
    SG: { en: "Singapore", th: "สิงคโปร์" },
    ASEAN: { en: "ASEAN (regional)", th: "อาเซียน (ระดับภูมิภาค)" },
  };
  const countryName = (c: string) => COUNTRY[c]?.[lang] ?? c;
  const WORD: Record<string, { en: string; th: string }> = {
    Tablet: { en: "Tablet", th: "ยาเม็ด" },
    Oral: { en: "Oral", th: "ทางปาก" },
  };
  const word = (v: string) => WORD[v]?.[lang] ?? v;

  interface Reg {
    id: string; country: string; authority: string; edition: string; status: string; kind: string; form: string; route: string;
    registration: string | null; waiver: string | null; adoption: string | null; row: ProjectedRow; sources: RichSource[];
  }
  const nul = (v: unknown) => (typeof v === "string" && v ? v : null);
  const view = $derived(model.status === "ready" ? model.view : null);
  const regs = $derived<Reg[]>((view?.rows ?? []).map((r) => ({
    id: r.id, country: str(r.country), authority: str(r.authority), edition: str(r.edition), status: str(r.status), kind: str(r.kind),
    form: str(r.form), route: str(r.route), registration: nul(r.registrationStatus), waiver: nul(r.beWaiverStatus), adoption: nul(r.nationalAdoptionStatus),
    row: r, sources: Array.isArray(r.sourceRefs) ? (r.sourceRefs as RichSource[]) : [],
  })));

  const kindName = (k: string) => ({ "product-specific-guidance": t.kindPsg, registration: t.kindReg, candidate: t.kindCand, "regional-guidance": t.kindRegional } as Record<string, string>)[k] ?? k;
  type Tone = "draft" | "ok" | "gap" | "neutral";
  function statusOf(r: Reg): { text: string; tone: Tone } {
    switch (r.status) {
      case "draft": return { text: t.stDraft, tone: "draft" };
      case "registered": return { text: t.stRegistered, tone: "ok" };
      case "candidate": return { text: t.stCandidate, tone: "gap" };
      case "regional-guidance": return { text: t.stRegional, tone: "neutral" };
      default: return { text: r.status || t.stOther, tone: "neutral" };
    }
  }
  const isRegional = (r: Reg) => r.kind === "regional-guidance" || r.country === "ASEAN";
  const taskFor = (id: string): OpenTask | undefined => view?.openTasks.find((x) => x.rowId === id);

  // What is still open on a row. Null fields on Thai and regional rows are unresolved, never a "no".
  function reviews(r: Reg): { text: string; sub?: string; unresolved: boolean }[] {
    const out: { text: string; sub?: string; unresolved: boolean }[] = [];
    if (r.country === "TH") {
      out.push(r.registration === null ? { text: t.thReg, unresolved: true } : { text: fill(t.regValue, { v: r.registration }), unresolved: false });
      out.push(r.waiver === null ? { text: t.thWaiver, unresolved: true } : { text: fill(t.waiverValue, { v: r.waiver }), unresolved: false });
    } else if (isRegional(r)) {
      out.push(r.adoption === null ? { text: t.adoption, sub: t.adoptionSub, unresolved: true } : { text: fill(t.adoptionValue, { v: r.adoption }), unresolved: false });
    }
    return out;
  }

  // Map tiles
  const usRows = $derived(regs.filter((r) => r.country === "US"));
  const regionalRows = $derived(regs.filter(isRegional));
  const nationalRows = $derived(regs.filter((r) => r.country === "SG" || r.country === "TH"));
  const otherRows = $derived(regs.filter((r) => !usRows.includes(r) && !regionalRows.includes(r) && !nationalRows.includes(r)));

  let selected = $state<string | null>(null);
  const rowEls = $state<Record<string, HTMLElement | undefined>>({});
  function pick(id: string) {
    selected = selected === id ? null : id;
    if (selected) rowEls[id]?.scrollIntoView({ block: "nearest" });
  }

  let drawer = $state<{ heading: string; entries: DrawerEntry[]; trigger: HTMLElement | null } | null>(null);
  function openSource(event: Event, r: Reg) {
    const label = `${r.authority} ${kindName(r.kind)}`;
    drawer = { heading: `${label}, ${r.edition}`, entries: [{ label, sources: r.sources }], trigger: event.currentTarget as HTMLElement };
  }
  const synthetic = $derived((view?.sources ?? []).some((s) => s.synthetic) || regs.some((r) => r.sources.some((s) => s.synthetic)));

  // Referral preview: the host passes the verified territory, evidence date and edition. Nothing here is sent anywhere.
  interface RefRow { id?: string; country?: string; authority?: string; kind?: string; status?: string; edition?: string }
  interface Referral { data: Record<string, unknown>; rows: RefRow[]; tasks: OpenTask[]; sources: RichSource[]; trigger: HTMLElement | null }
  let referral = $state<Referral | null>(null);
  let referralHead: HTMLElement | undefined = $state();
  let refBusy = $state(false);
  let refError = $state("");
  let copied = $state("");
  const canPreview = $derived(Boolean(drugId && territory && evidenceCutoff && release));
  async function previewReferral(event: Event) {
    const trigger = event.currentTarget as HTMLElement;
    if (!drugId || !evidenceCutoff || !release || !territory) return;
    refBusy = true;
    refError = "";
    try {
      const res = await onaction({ action: "exportReferral", module: "regulatory", payload: { drugId, territory, cutoff: evidenceCutoff, release } });
      if (res.ok) {
        const d = (res.data ?? {}) as Record<string, unknown>;
        referral = {
          data: d, trigger,
          rows: Array.isArray(d.rows) ? (d.rows as RefRow[]) : [],
          tasks: Array.isArray(d.openTasks) ? (d.openTasks as OpenTask[]) : [],
          sources: Array.isArray(d.sources) ? (d.sources as RichSource[]) : [],
        };
        copied = "";
        queueMicrotask(() => referralHead?.focus());
      } else {
        refError = res.errors.map((e) => e.message).join(" ");
      }
    } catch (error) {
      refError = error instanceof Error ? error.message : String(error);
    } finally {
      refBusy = false;
    }
  }
  function closeReferral() {
    const back = referral?.trigger ?? null;
    referral = null;
    queueMicrotask(() => back?.isConnected && back.focus());
  }
  const refText = $derived.by(() => {
    if (!referral) return "";
    const d = referral.data;
    return [
      t.refDisclaimer,
      `${t.refScope}: ${str(drugId)}, ${territory ?? ""}`,
      `${t.refCutoff}: ${str(d.cutoff)}`,
      `${t.refEdition}: ${str((d.edition as { id?: unknown } | undefined)?.id)}`,
      ...referral.rows.map((r) => `${countryName(str(r.country))}, ${str(r.authority)}, ${kindName(str(r.kind))}, ${str(r.status)}, ${str(r.edition)}`),
      ...referral.tasks.map((x) => `${t.refTasks}: ${x.label}`),
    ].join("\n");
  });
  async function copyReferral() {
    try {
      await navigator.clipboard.writeText(refText);
      copied = t.refCopied;
    } catch {
      copied = t.refCopyFailed;
    }
  }

  $effect(() => {
    document.title = `${t.title} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });
</script>

<h1>{t.title}</h1>
<p class="lede mt">{t.lede}</p>
{#if drugId}<p class="chips"><span class="chip" lang="en">{drugId}</span>
    <span class="chip" class:chip-gap={synthetic}>{synthetic ? t.fixtureChip : t.scopedChip}</span></p>
  <p class="small mt"><a href={`#/drug/${encodeURIComponent(drugId)}`}>{t.back}</a></p>{/if}

{#if model.status === "ready" && view}<CoverageChips sources={allSources(view as never)} {lang} />{/if}

{#if model.status === "loading"}
  <div class="state" role="status"><h2>{t.loading}</h2></div>
{:else if model.status === "unavailable"}
  <div class="state" role="alert" data-testid="regulatory-unavailable">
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
    {#if regs.length === 0}
      <p class="empty panel mt" data-testid="regulatory-empty">{t.empty}</p>
    {:else}
      <section class="panel answer" aria-labelledby="rg-ans-h">
        <div class="panel-head"><h2 id="rg-ans-h">{t.answerTitle}</h2><span class="panel-meta">{t.answerMeta}</span></div>
        <div class="panel-body">
          <p>{t.answerSentence}</p>
          <p class="sep mt"><svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg><span>{t.boundary}</span></p>
        </div>
      </section>

      <section class="panel mt5" aria-labelledby="rg-map-h">
        <div class="panel-head"><h2 id="rg-map-h">{t.mapTitle}</h2><span class="panel-meta">{t.mapMeta}</span></div>
        <div class="panel-body">
          <p class="small">{t.mapNote}</p>
          <div class="map" data-testid="regulatory-map">
            {#if usRows.length}
              <div class="grp us">
                {#each usRows as r (r.id)}{@render tile(r)}{/each}
              </div>
            {/if}
            {#if regionalRows.length || nationalRows.length}
              <div class="grp region">
                {#if regionalRows.length}
                  <p class="gh">{t.mapRegional}</p>
                  <div class="tiles">{#each regionalRows as r (r.id)}{@render tile(r)}{/each}</div>
                {/if}
                {#if nationalRows.length}
                  <p class="gh">{t.mapNational}</p>
                  <div class="tiles">{#each nationalRows as r (r.id)}{@render tile(r)}{/each}</div>
                {/if}
              </div>
            {/if}
            {#if otherRows.length}
              <div class="grp other"><p class="gh">{t.mapOther}</p><div class="tiles">{#each otherRows as r (r.id)}{@render tile(r)}{/each}</div></div>
            {/if}
          </div>
        </div>
      </section>

      <section class="panel mt5" aria-labelledby="rg-tab-h">
        <div class="panel-head"><h2 id="rg-tab-h">{t.tableTitle}</h2><span class="panel-meta">{t.tableMeta}</span></div>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="twrap" tabindex="0" role="region" aria-label={region(t.tableTitle)}>
          <table class="rows" data-testid="regulatory-table">
            <caption class="sr-only">{t.tableTitle}</caption>
            <thead><tr><th scope="col">{t.colJur}</th><th scope="col">{t.colDoc}</th><th scope="col">{t.colStatus}</th><th scope="col">{t.colForm}</th><th scope="col">{t.colReview}</th><th scope="col">{t.colSource}</th></tr></thead>
            <tbody>
              {#each regs as r (r.id)}
                {@const st = statusOf(r)}
                {@const rv = reviews(r)}
                {@const task = taskFor(r.id)}
                <tr data-row={r.id} data-country={r.country} class:sel={selected === r.id} aria-current={selected === r.id ? "true" : undefined} bind:this={rowEls[r.id]}>
                  <td data-label={t.colJur}><b>{countryName(r.country)}</b><span class="small block"><span lang="en">{r.authority}</span></span></td>
                  <td data-label={t.colDoc}>{kindName(r.kind)}<span class="small block">{t.edition}: <span lang="en">{r.edition}</span></span></td>
                  <td data-label={t.colStatus}>
                    {#if st.tone === "draft"}
                      <span class="tag st-gap" data-testid="status-draft"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{st.text}</span>
                      <span class="small block">{t.stDraftNote}</span>
                    {:else if st.tone === "ok"}
                      <span class="tag tag-observed"><svg class="icon" aria-hidden="true"><use href="#i-check" /></svg>{st.text}</span>
                    {:else if st.tone === "gap"}
                      <span class="tag st-gap"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{st.text}</span>
                    {:else}
                      <span class="tag st-neutral">{st.text}</span>
                    {/if}
                  </td>
                  <td data-label={t.colForm}>{word(r.form)}, {word(r.route)}</td>
                  <td data-label={t.colReview}>
                    {#if rv.length === 0}
                      <span class="small">{t.noneOpen}</span>
                    {:else}
                      <ul class="plainlist">
                        {#each rv as x, i (i)}
                          <li>
                            {#if x.unresolved}<span class="tag st-gap" data-testid="unresolved"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{x.text}</span>{:else}{x.text}{/if}
                            {#if x.sub}<span class="small block">{x.sub}</span>{/if}
                          </li>
                        {/each}
                      </ul>
                      {#if task}<span class="small block">{t.reviewTask}: <span lang="en">{task.label}</span></span>{/if}
                    {/if}
                  </td>
                  <td data-label={t.colSource}>
                    {#if r.sources.length}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: `${r.authority} ${kindName(r.kind)}` })} onclick={(e) => openSource(e, r)}>{t.colSource}</button>{:else}<span class="small">{t.noRowSource}</span>{/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>
      <section class="panel mt5" aria-labelledby="rg-ref-h" data-testid="referral-section">
        <div class="panel-head"><h2 id="rg-ref-h" tabindex="-1" bind:this={referralHead}>{t.refTitle}</h2><span class="panel-meta">{t.refMeta}</span></div>
        <div class="panel-body">
          <p class="legal-note"><svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg><span>{t.refDisclaimer}</span></p>
          <p class="small mt">{t.refHelp}</p>
          {#if canPreview}
            <p class="mt btns"><button type="button" class="btn btn-2" onclick={previewReferral} disabled={refBusy} data-testid="export-referral">{t.refButton}</button></p>
          {:else}
            <p class="small mt" data-testid="referral-blocked">{t.refBlocked}</p>
          {/if}
          {#if refError}<p class="field-msg mt" role="alert">{refError}</p>{/if}
          {#if referral}
            <div class="refbox mt" data-testid="referral-preview">
              <dl class="kv">
                <dt>{t.refScope}</dt><dd><span lang="en" class="hash">{str(drugId)}</span>, {territory ? (territory === "ALL" ? "ALL" : countryName(territory)) : ""}</dd>
                <dt>{t.refCutoff}</dt><dd>{str(referral.data.cutoff) ? day(str(referral.data.cutoff)) : "-"}</dd>
                <dt>{t.refEdition}</dt><dd lang="en">{str((referral.data.edition as { id?: unknown } | undefined)?.id) || "-"}</dd>
                <dt>{t.refRows}</dt>
                <dd>{#if referral.rows.length}<ul class="plainlist">{#each referral.rows as r, i (i)}<li>{countryName(str(r.country))}, <span lang="en">{str(r.authority)}</span>, {kindName(str(r.kind))}, {str(r.status)}</li>{/each}</ul>{:else}{t.refNone}{/if}</dd>
                <dt>{t.refTasks}</dt>
                <dd>{#if referral.tasks.length}<ul class="plainlist">{#each referral.tasks as x (x.id)}<li lang="en">{x.label}{#if x.owner} ({x.owner}){/if}</li>{/each}</ul>{:else}{t.refNone}{/if}</dd>
                <dt>{t.refSources}</dt>
                <dd>{#if referral.sources.length}<ul class="plainlist">{#each referral.sources as s, i (i)}<li lang="en">{s.sourceId}</li>{/each}</ul>{:else}{t.refNone}{/if}</dd>
              </dl>
              <p class="mt btns">
                <button type="button" class="btn btn-2 btn-sm" onclick={copyReferral}>{t.refCopy}</button>
                <button type="button" class="btn btn-sm" onclick={closeReferral}>{t.refClose}</button>
                <span class="small" role="status" aria-live="polite">{copied}</span>
              </p>
            </div>
          {/if}
        </div>
      </section>
    {/if}

    <details class="more basis mt">
      <summary>{t.basisTitle}</summary>
      {#if view}
        <p class="small">{t.edition2}: <code>{view.edition.id}</code>, {t.asOf} <code>{view.edition.asOf}</code></p>
        <h3 class="cov">{t.tasksTitle}</h3>
        {#if view.openTasks.length === 0}
          <p class="small">{t.noTasks}</p>
        {:else}
          <ul class="plainlist">{#each view.openTasks as task (task.id)}<li lang="en">{task.label}{#if task.owner} ({task.owner}){/if}</li>{/each}</ul>
        {/if}
        {#if view.sources.length === 0}
          <p class="small">{t.noSources}</p>
        {:else}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div class="twrap" tabindex="0" role="region" aria-label={region(t.basisTitle)}>
            <table>
              <thead><tr><th scope="col">{t.sourceHead}</th><th scope="col">{t.locatorHead}</th><th scope="col">{t.coverageHead}</th><th scope="col">SHA-256</th></tr></thead>
              <tbody>
                {#each view.sources as s (s.sourceId + s.locator + s.sha256)}
                  <tr><td lang="en">{s.sourceId} ({s.edition})</td><td lang="en">{s.locator}</td><td>{coverageLabel(lang, s as RichSource) || t.coverageNone}</td><td class="hash">{s.sha256}</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      {/if}
    </details>
  {/if}
{/if}

{#snippet tile(r: Reg)}
  {@const st = statusOf(r)}
  {@const rv = reviews(r).filter((x) => x.unresolved)}
  <button type="button" class="tile" class:on={selected === r.id} aria-pressed={selected === r.id} aria-label={fill(t.select, { what: `${countryName(r.country)}, ${r.authority}, ${kindName(r.kind)}` })} onclick={() => pick(r.id)} data-testid="map-tile" data-country={r.country}>
    <span class="tc">{countryName(r.country)}</span>
    <span class="ta" lang="en">{r.authority}</span>
    <span class="tk">{kindName(r.kind)}</span>
    <span class="tag {st.tone === 'ok' ? 'tag-observed' : st.tone === 'neutral' ? 'st-neutral' : 'st-gap'}">{st.text}</span>
    {#each rv as x, i (i)}<span class="tu"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{x.text}</span>{/each}
  </button>
{/snippet}

<SourceDrawer open={drawer !== null} {lang} heading={drawer?.heading ?? ""} entries={drawer?.entries ?? []} trigger={drawer?.trigger ?? null} onclose={() => (drawer = null)} />

<style>
  .twrap { overflow-x: auto; }
  .twrap:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .cite { white-space: nowrap; }
  .legal-note { display: flex; gap: var(--s2); align-items: flex-start; max-width: 80ch; padding: 8px 12px; border: 1px solid var(--ctl); border-radius: var(--r-control); background: var(--surface); color: var(--ink); font-size: var(--t-sm); font-weight: 600; }
  .legal-note .icon { flex: none; margin-top: 3px; }
  .btns { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .refbox { border-top: 1px solid var(--line); padding-top: var(--s3); }
  .kv { display: grid; grid-template-columns: minmax(96px, 24%) minmax(0, 1fr); gap: 4px var(--s3); font-size: var(--t-sm); }
  .kv dt { color: var(--muted); font-size: var(--t-xs); font-weight: 600; padding-top: 2px; }
  .kv dd { overflow-wrap: anywhere; min-width: 0; }
  @media (max-width: 560px) { .kv { grid-template-columns: minmax(0, 1fr); } }
  .block { display: block; }
  .mt5 { margin-top: var(--s5); }
  .notice { margin-top: var(--s4); display: flex; gap: var(--s2); align-items: flex-start; padding: 8px 12px; border: 1px solid var(--amber-line); background: var(--amber-bg); color: var(--amber); border-radius: var(--r-control); font-weight: 700; font-size: var(--t-sm); max-width: 80ch; }
  .answer { margin-top: var(--s5); }
  .sep { display: flex; gap: var(--s2); align-items: flex-start; max-width: 80ch; padding: 8px 12px; border: 1px solid var(--ctl); border-radius: var(--r-control); background: var(--surface); color: var(--ink); font-size: var(--t-sm); }
  .st-gap { background: var(--amber-bg); color: var(--amber); box-shadow: inset 0 0 0 1px var(--amber-line); }
  .st-neutral { background: var(--neutral-bg); color: var(--ink); box-shadow: inset 0 0 0 1px var(--ctl); }
  .plainlist li { padding: 2px 0; overflow-wrap: anywhere; }
  .cov { font-size: var(--t-sm); color: var(--head); margin-top: var(--s3); }
  .rows td { min-width: 0; }
  tr.sel td { background: var(--select); }
  .basis code { font-size: var(--t-xs); }

  .map { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: var(--s4); margin-top: var(--s3); align-items: start; }
  .grp { display: grid; gap: var(--s2); min-width: 0; }
  .grp.region { border: 1.5px dashed var(--ctl); border-radius: var(--r-panel); padding: var(--s3); }
  .grp.other { grid-column: 1 / -1; }
  .gh { font-size: var(--t-xs); font-weight: 700; color: var(--muted); }
  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: var(--s2); }
  .tile { display: grid; gap: 4px; align-content: start; justify-items: start; text-align: left; min-width: 0; padding: var(--s3); border: 1.5px solid var(--ctl); border-radius: var(--r-control); background: var(--surface); color: var(--ink); cursor: pointer; font-size: var(--t-sm); }
  .tile:hover { background: var(--surface-2); }
  .tile.on { background: var(--select); border-color: var(--link); }
  .tc { font-weight: 700; color: var(--head); overflow-wrap: anywhere; }
  .ta { font-size: var(--t-xs); font-weight: 600; color: var(--ink-2); }
  .tk { font-size: var(--t-xs); color: var(--muted); }
  .tu { display: flex; gap: 6px; align-items: flex-start; font-size: var(--t-xs); font-weight: 600; color: var(--amber); }
  .tu .icon { width: 14px; height: 14px; margin-top: 3px; }

  @media (max-width: 900px) { .map { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 640px) {
    .rows thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr, .rows td { display: block; width: 100%; }
    .rows tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
    .rows td { border: 0; padding: 4px var(--s4); }
    .rows td::before { content: attr(data-label); display: block; font-size: var(--t-xs); font-weight: 700; color: var(--muted); }
    tr.sel td { background: transparent; }
    tr.sel { background: var(--select); }
  }
</style>
