<script lang="ts">
  import SourceCell from "../SourceCell.svelte";
  import { sourceName } from "../../../lib/sourceNames.ts";
  import PageHeader from "../../PageHeader.svelte";
  import { drugName, tr } from "../../../lib/state.svelte.ts";
  import type { OpenTask, ProjectedRow } from "../../../lib/g3/index.ts";
  import type { ViewProps } from "../a/ModuleHost.svelte";
  import SourceDrawer, { type DrawerEntry, type RichSource } from "./SourceDrawer.svelte";
  import { formatDay } from "../../../lib/dates.ts";
  import { coverageLabel } from "./CoverageChips.svelte";

  let { model, lang, drugId, onaction, territory, evidenceCutoff, release }: ViewProps = $props();

  const S = {
    en: {
      title: "Regulatory",
      lede: "What each authority has published for this drug, kept under that authority. A US approval, a US draft, a Singapore registration, a Thai candidate and regional guidance are separate rows and never stand in for one another.",
      howToRead: "How to read this view",
      summaryTitle: "Coverage and active source",
      dataStatus: "Data status",
      summaryDate: "Date",
      coversHead: "What it covers",
      summaryCovers: "Covers {rows} regulatory records, one row per authority document.",
      jurisdictionHead: "Jurisdictions in this scope",
      recordCount: "{n} recorded",
      noRecordScope: "Unavailable: no record in this scope",
      answerTitle: "How to read these rows",
      answerMeta: "Records, not conclusions",
      answerSentence: "Each row states what one authority published, with its edition and status. A row from one country says nothing about another. Thai registration and any bioequivalence waiver stay open review tasks until Thai evidence is attached.",
      boundary: "This page records published documents. It does not say what is required in any country, and it is not legal advice.",
      fixtureChip: "Fixture data (synthetic), not live coverage",
      scopedChip: "Captured sample, full coverage not measured",
      back: "Back to the dossier",
      mapTitle: "Map by authority",
      mapMeta: "Schematic, not geographic",
      mapNote: "Rows with the same authority, document and status share one tile. Choose a tile to highlight its rows in the table below, which is the full record.",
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
      licence: "Registration number",
      application: "Reference application",
      kindApproval: "New drug application",
      approvalNumber: "Application number",
      approvedOn: "First approved {d}",
      applicant: "Applicant in FDA's file",
      approvalClass: "FDA class",
      classes: { "TYPE 1": "new molecular entity", "TYPE 2": "new active ingredient", "TYPE 3": "new dosage form", "TYPE 4": "new combination", "TYPE 4/5": "new combination, new formulation or manufacturer", "TYPE 5": "new formulation or manufacturer", "TYPE 10": "new indication filed as its own application" },
      priority: { priority: "priority review", standard: "standard review" },
      supplementOne: "1 approved supplement",
      supplements: "{n} approved supplements",
      supplementLast: "latest {d}",
      letter: "Approval letter (PDF, FDA)",
      stPrescription: "On prescription",
      stOtc: "Over the counter",
      stDiscontinued: "Discontinued in the US",
      stDiscontinuedNote: "FDA's file gives no reason. It says nothing about supply in Thailand.",
      stNotStated: "Marketing status not stated",
      kindPsg: "Product-specific guidance",
      kindReg: "Registration",
      kindCand: "Candidate record",
      kindList: "National List of Essential Medicines, hospital list",
      kindRegional: "Regional guidance",
      stDraft: "Draft",
      stDraftNote: "Draft status is shown as published. It is not a final recommendation.",
      stRegistered: "Registered",
      stCandidate: "Candidate, unconfirmed",
      stRegional: "Regional guidance",
      stOther: "Status as recorded",
      stBasic: "Basic list (b)",
      stSupplemental: "Supplemental list (s)",
      stExclusive: "Exclusive list (ex), for specific diseases",
      stR1: "Restricted list 1 (R1), special government programmes",
      stR2: "Restricted list 2 (R2), special use rules",
      listNote: "Being on this list does not prove a Thai registration. Check the product with the Thai FDA.",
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
      lede: "สิ่งที่แต่ละหน่วยงานเผยแพร่เกี่ยวกับยานี้ จัดเก็บภายใต้หน่วยงานนั้น การอนุมัติของสหรัฐฯ ร่างของสหรัฐฯ การขึ้นทะเบียนของสิงคโปร์ รายการผู้สมัครของไทย และแนวทางระดับภูมิภาค เป็นแถวแยกกัน และไม่ใช้แทนกันได้",
      howToRead: "วิธีอ่านหน้านี้",
      summaryTitle: "ความครอบคลุมและแหล่งข้อมูลที่ใช้",
      dataStatus: "สถานะข้อมูล",
      summaryDate: "วันที่",
      coversHead: "สิ่งที่แหล่งข้อมูลบันทึก",
      summaryCovers: "ครอบคลุมบันทึกด้านกฎระเบียบ {rows} รายการ หนึ่งแถวต่อหนึ่งเอกสารของหน่วยงาน",
      jurisdictionHead: "เขตอำนาจในขอบเขตนี้",
      recordCount: "บันทึกไว้ {n} รายการ",
      noRecordScope: "ไม่พร้อมใช้งาน: ไม่มีบันทึกในขอบเขตนี้",
      answerTitle: "วิธีอ่านแถวเหล่านี้",
      answerMeta: "เป็นบันทึก ไม่ใช่ข้อสรุป",
      answerSentence: "แต่ละแถวระบุสิ่งที่หน่วยงานหนึ่งเผยแพร่ พร้อมรุ่นและสถานะ แถวของประเทศหนึ่งไม่ได้บอกอะไรเกี่ยวกับอีกประเทศหนึ่ง การขึ้นทะเบียนในไทยและการยกเว้นการศึกษาชีวสมมูลยังเป็นงานตรวจสอบที่เปิดอยู่ จนกว่าจะแนบหลักฐานของไทย",
      boundary: "หน้านี้บันทึกเอกสารที่เผยแพร่ ไม่ได้บอกว่าประเทศใดกำหนดอะไร และไม่ใช่คำแนะนำทางกฎหมาย",
      fixtureChip: "ข้อมูลตัวอย่างสมมติ ไม่ใช่ความครอบคลุมจริง",
      scopedChip: "ตัวอย่างที่เก็บมา ยังไม่ได้วัดความครอบคลุมทั้งหมด",
      back: "กลับไปแฟ้มข้อมูลยา",
      mapTitle: "แผนที่ตามหน่วยงาน",
      mapMeta: "แผนผังย่อ ไม่ใช่แผนที่ภูมิศาสตร์",
      mapNote: "แถวที่มีหน่วยงาน เอกสาร และสถานะเดียวกันจะรวมอยู่ในช่องเดียว เลือกช่องเพื่อไฮไลต์แถวเหล่านั้นในตารางด้านล่าง ซึ่งเป็นบันทึกฉบับเต็ม",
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
      licence: "เลขทะเบียน",
      application: "คำขอยาอ้างอิง",
      kindApproval: "คำขอขึ้นทะเบียนยาใหม่ (NDA)",
      approvalNumber: "เลขที่คำขอ",
      approvedOn: "อนุมัติครั้งแรก {d}",
      applicant: "ผู้ยื่นคำขอตามไฟล์ของ FDA",
      approvalClass: "ประเภทตาม FDA",
      classes: { "TYPE 1": "ตัวยาสำคัญใหม่", "TYPE 2": "รูปเกลือหรือรูปทางเคมีใหม่ของตัวยา", "TYPE 3": "รูปแบบยาใหม่", "TYPE 4": "สูตรผสมใหม่", "TYPE 4/5": "สูตรผสมใหม่ สูตรตำรับหรือผู้ผลิตใหม่", "TYPE 5": "สูตรตำรับหรือผู้ผลิตใหม่", "TYPE 10": "ข้อบ่งใช้ใหม่ที่ยื่นเป็นคำขอแยก" },
      priority: { priority: "พิจารณาแบบเร่งด่วน", standard: "พิจารณาแบบปกติ" },
      supplementOne: "คำขอเพิ่มเติมที่อนุมัติแล้ว 1 ฉบับ",
      supplements: "คำขอเพิ่มเติมที่อนุมัติแล้ว {n} ฉบับ",
      supplementLast: "ล่าสุด {d}",
      letter: "หนังสืออนุมัติ (PDF จาก FDA)",
      stPrescription: "จำหน่ายตามใบสั่งแพทย์",
      stOtc: "ซื้อได้โดยไม่ต้องมีใบสั่งแพทย์",
      stDiscontinued: "เลิกจำหน่ายในสหรัฐฯ",
      stDiscontinuedNote: "ไฟล์ของ FDA ไม่ได้ระบุเหตุผล และไม่ได้บอกเรื่องการมียาในไทย",
      stNotStated: "ไม่ได้ระบุสถานะการจำหน่าย",
      kindPsg: "แนวทางเฉพาะผลิตภัณฑ์",
      kindReg: "การขึ้นทะเบียน",
      kindCand: "รายการผู้สมัคร",
      kindList: "บัญชียาหลักแห่งชาติ บัญชียาสำหรับโรงพยาบาล",
      kindRegional: "แนวทางระดับภูมิภาค",
      stDraft: "ฉบับร่าง",
      stDraftNote: "แสดงสถานะฉบับร่างตามที่เผยแพร่ ไม่ใช่ข้อเสนอแนะฉบับสุดท้าย",
      stRegistered: "ขึ้นทะเบียนแล้ว",
      stCandidate: "ผู้สมัคร ยังไม่ยืนยัน",
      stRegional: "แนวทางระดับภูมิภาค",
      stOther: "สถานะตามที่บันทึก",
      stBasic: "บัญชียาพื้นฐาน (b)",
      stSupplemental: "บัญชียาทางเลือก (s)",
      stExclusive: "บัญชียาเฉพาะโรค (ex)",
      stR1: "บัญชียาสำหรับโครงการพิเศษของหน่วยงานของรัฐ (R1)",
      stR2: "บัญชียาพิเศษที่กำหนดแนวทางการใช้ยา (R2)",
      listNote: "การอยู่ในบัญชีนี้ไม่ได้ยืนยันว่ายาขึ้นทะเบียนในไทย ให้ตรวจผลิตภัณฑ์กับ อย. ไทย",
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
  /** A date inside a sentence never breaks across two lines. */
  const oneLine = (v: string) => day(v).replaceAll(" ", "\u00a0");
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

  /** The number a reader needs to find this one record at the authority. */
  function recordOf(r: Reg): string {
    const licence = /^hsa:(SIN[0-9A-Z]+)$/.exec(r.id)?.[1];
    if (licence) return `${t.licence}: ${licence}`;
    return str(r.row.applicationNumber) ? `${r.kind === "approval" ? t.approvalNumber : t.application}: ${str(r.row.applicationNumber)}` : "";
  }
  /** FDA's class and review of the first approval, and the supplements approved since. */
  function approvalFacts(row: ProjectedRow): string[] {
    const count = Number(row.supplements);
    const review = (t.priority as Record<string, string>)[str(row.reviewPriority)];
    const code = str(row.submissionClass);
    const word = (t.classes as Record<string, string>)[code];
    const kind = code.replace("TYPE", "Type") + (word ? ` (${word})` : "");
    return [
      kind || review ? `${t.approvalClass}: ${[kind, review].filter(Boolean).join(", ")}` : "",
      count ? [count === 1 ? t.supplementOne : fill(t.supplements, { n: count }),
        str(row.lastSupplement) && fill(t.supplementLast, { d: oneLine(str(row.lastSupplement)) })].filter(Boolean).join(", ") : "",
    ].filter(Boolean);
  }
  const letterOf = (row: ProjectedRow) => (str(row.letter).startsWith("https://www.accessdata.fda.gov/") ? str(row.letter) : "");
  const kindName = (k: string) => ({ "product-specific-guidance": t.kindPsg, registration: t.kindReg, approval: t.kindApproval, candidate: t.kindCand, "regional-guidance": t.kindRegional, "essential-medicine": t.kindList } as Record<string, string>)[k] ?? k;
  type Tone = "draft" | "ok" | "gap" | "neutral";
  function statusOf(r: Reg): { text: string; tone: Tone } {
    switch (r.status) {
      case "draft": return { text: t.stDraft, tone: "draft" };
      case "registered": return { text: t.stRegistered, tone: "ok" };
      case "candidate": return { text: t.stCandidate, tone: "gap" };
      case "regional-guidance": return { text: t.stRegional, tone: "neutral" };
      case "basic": return { text: t.stBasic, tone: "neutral" };
      case "supplemental": return { text: t.stSupplemental, tone: "neutral" };
      case "exclusive": return { text: t.stExclusive, tone: "neutral" };
      case "restricted-1": return { text: t.stR1, tone: "neutral" };
      case "restricted-2": return { text: t.stR2, tone: "neutral" };
      case "prescription": return { text: t.stPrescription, tone: "ok" };
      case "over-the-counter": return { text: t.stOtc, tone: "ok" };
      case "discontinued": return { text: t.stDiscontinued, tone: "neutral" };
      case "not-stated": return { text: t.stNotStated, tone: "gap" };
      default: return { text: r.status || t.stOther, tone: "neutral" };
    }
  }
  const isRegional = (r: Reg) => r.kind === "regional-guidance" || r.country === "ASEAN";
  const taskFor = (id: string): OpenTask | undefined => view?.openTasks.find((x) => x.rowId === id);

  // What is still open on a row. Null fields on Thai and regional rows are unresolved, never a "no".
  function reviews(r: Reg): { text: string; sub?: string; unresolved: boolean }[] {
    const out: { text: string; sub?: string; unresolved: boolean }[] = [];
    if (r.kind === "essential-medicine") {
      out.push({ text: t.listNote, unresolved: false });
    } else if (r.country === "TH") {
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

  const jurisdictionOrder = ["US", "TH", "SG", "ASEAN"];
  const jurisdictionRows = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const r of regs) {
      const key = isRegional(r) ? "ASEAN" : r.country;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const extra = [...counts.keys()].filter((k) => !jurisdictionOrder.includes(k));
    return [...jurisdictionOrder, ...extra].map((key) => ({ key, name: countryName(key), count: counts.get(key) ?? 0 }));
  });

  const tileKey = (r: Reg) => JSON.stringify([r.country, r.authority, r.kind, statusOf(r).text, reviews(r).filter((x) => x.unresolved).map((x) => x.text)]);
  function tilesOf(rows: Reg[]) {
    const groups = new Map<string, Reg[]>();
    for (const r of rows) groups.set(tileKey(r), [...(groups.get(tileKey(r)) ?? []), r]);
    return [...groups].map(([key, members]) => ({ key, rows: members }));
  }

  let selected = $state<string | null>(null);
  const rowEls = $state<Record<string, HTMLElement | undefined>>({});
  function pick(key: string, first: string) {
    selected = selected === key ? null : key;
    if (selected) rowEls[first]?.scrollIntoView({ block: "nearest" });
  }

  let drawer = $state<{ heading: string; entries: DrawerEntry[]; trigger: HTMLElement | null } | null>(null);
  function openSource(event: Event, r: Reg) {
    const label = `${r.authority} ${kindName(r.kind)}`;
    drawer = { heading: `${label}, ${r.edition}`, entries: [{ label, sources: r.sources }], trigger: event.currentTarget as HTMLElement };
  }
  const synthetic = $derived((view?.sources ?? []).some((s) => s.synthetic) || regs.some((r) => r.sources.some((s) => s.synthetic)));
  const activeSources = $derived(view?.sources ?? []);
  const sourceNames = $derived([...new Set(activeSources.map((s) => `${sourceName(s)} (${s.edition})`))].join(", "));
  const coverageNotes = $derived([...new Set(activeSources.map((s) => coverageLabel(lang, s as RichSource)).filter((x): x is string => Boolean(x)))].join(", "));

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

<PageHeader title={t.title}>
  {#snippet pretitle()}
    {#if drugId}<nav class="crumb" aria-label={tr("crumbLabel")}><a href="#/">{tr("navDossiers")}</a><span aria-hidden="true">/</span><span>{tr("railCase")}</span></nav>
    {:else}<p>{tr("railMarketPatents")}</p>{/if}
  {/snippet}
</PageHeader>
{#if drugId}
  <p class="scope-line"><span class="ident" lang="en">{drugName(drugId)}</span> <a href={`#/drug/${encodeURIComponent(drugId)}`}>{t.back}</a></p>
{/if}

{#if model.status === "loading"}
  <div class="state" role="status"><h2>{t.loading}</h2></div>
{:else if model.status === "unavailable"}
  <div class="state" role="alert" data-testid="regulatory-unavailable">
    <p>{model.reason === "no-reader" ? t.noReader : `${t.failed} ${model.message}`}</p>
  </div>
{:else}
  {#if view}
    <section class="status-block" aria-labelledby="rg-status-h">
      <div class="status-head"><h2 id="rg-status-h">{t.summaryTitle}</h2><span class="status-meta">{t.answerMeta}</span></div>
      {#if view.status !== "available"}
        <p class="status-warn" role="status">
          <svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>
          <span>{view.status === "unavailable" ? t.statusUnavailable : view.status === "incompatible" ? t.statusIncompatible : t.statusPartial}</span>
        </p>
      {/if}
      {#if view.status === "available" || view.status === "partial"}
        <p class="status-line"><span class="status-key">{t.dataStatus}:</span> <span class:chip-gap={synthetic}>{synthetic ? t.fixtureChip : t.scopedChip}</span></p>
        <dl class="src-summary">
          <div><dt>{t.sourceHead}</dt><dd class="ident" lang="en">{sourceNames || t.noSources}</dd></div>
          <div><dt>{t.summaryDate}</dt><dd><span class="num">{view.edition.asOf ? day(view.edition.asOf) : "-"}</span></dd></div>
          <div><dt>{t.coverageHead}</dt><dd>{coverageNotes || t.coverageNone}</dd></div>
          <div><dt>{t.coversHead}</dt><dd>{fill(t.summaryCovers, { rows: regs.length })}</dd></div>
          <div><dt>{t.jurisdictionHead}</dt><dd><ul class="jur-list">{#each jurisdictionRows as j (j.key)}<li><span>{j.name}</span>: {j.count > 0 ? fill(t.recordCount, { n: j.count }) : t.noRecordScope}</li>{/each}</ul></dd></div>
        </dl>
      {/if}
    </section>

    {#if view.status === "available" || view.status === "partial"}
      <p class="qualification"><svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg><span>{t.boundary}</span></p>

      <details class="more howto">
        <summary>{t.howToRead}</summary>
        <div class="howto-body">
          <p>{t.lede}</p>
          <p>{t.answerSentence}</p>
        </div>
      </details>

      {#if regs.length === 0}
        <p class="empty panel mt" data-testid="regulatory-empty">{t.empty}</p>
      {:else}
        <section class="panel mt5" aria-labelledby="rg-map-h">
          <div class="panel-head"><h2 id="rg-map-h">{t.mapTitle}</h2><span class="panel-meta">{t.mapMeta}</span></div>
          <div class="panel-body">
            <p class="small">{t.mapNote}</p>
            <div class="map" data-testid="regulatory-map">
              {#if usRows.length}
                <div class="grp us">
                  {#each tilesOf(usRows) as g (g.key)}{@render tile(g.key, g.rows)}{/each}
                </div>
              {/if}
              {#if regionalRows.length || nationalRows.length}
                <div class="grp region">
                  {#if regionalRows.length}
                    <p class="gh">{t.mapRegional}</p>
                    <div class="tiles">{#each tilesOf(regionalRows) as g (g.key)}{@render tile(g.key, g.rows)}{/each}</div>
                  {/if}
                  {#if nationalRows.length}
                    <p class="gh">{t.mapNational}</p>
                    <div class="tiles">{#each tilesOf(nationalRows) as g (g.key)}{@render tile(g.key, g.rows)}{/each}</div>
                  {/if}
                </div>
              {/if}
              {#if otherRows.length}
                <div class="grp other"><p class="gh">{t.mapOther}</p><div class="tiles">{#each tilesOf(otherRows) as g (g.key)}{@render tile(g.key, g.rows)}{/each}</div></div>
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
                  <tr data-row={r.id} data-country={r.country} class:sel={selected === tileKey(r)} aria-current={selected === tileKey(r) ? "true" : undefined} bind:this={rowEls[r.id]}>
                    <td data-label={t.colJur}><b>{countryName(r.country)}</b><span class="small block"><span class="ident" lang="en">{r.authority}</span></span></td>
                    <td data-label={t.colDoc}>{kindName(r.kind)}{#if r.kind === "essential-medicine"}<span class="small block" lang="en">{str(r.row.originalName)}</span>{/if}{#if recordOf(r)}<span class="small block">{recordOf(r)}</span>{/if}{#if r.kind === "approval"}
                      <span class="small block"><b>{fill(t.approvedOn, { d: oneLine(str(r.row.approvalDate)) })}</b></span>
                      {#if str(r.row.applicant)}<span class="small block">{t.applicant}: <span lang="en">{str(r.row.applicant)}</span></span>{/if}
                      {#each approvalFacts(r.row) as fact (fact)}<span class="small block">{fact}</span>{/each}
                      {#if letterOf(r.row)}<span class="small block"><a href={letterOf(r.row)} target="_blank" rel="noopener noreferrer">{t.letter}</a></span>{/if}
                    {/if}<span class="small block">{t.edition}: <span class="ident" lang="en">{r.edition}</span></span></td>
                    <td data-label={t.colStatus}>
                      {#if st.tone === "draft"}
                        <span class="status-text st-gap" data-testid="status-draft"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{st.text}</span>
                        <span class="small block">{t.stDraftNote}</span>
                      {:else if st.tone === "ok"}
                        <span class="status-text st-ok"><svg class="icon" aria-hidden="true"><use href="#i-check" /></svg>{st.text}</span>
                      {:else if st.tone === "gap"}
                        <span class="status-text st-gap"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{st.text}</span>
                      {:else}
                        <span class="status-text st-neutral">{st.text}</span>
                        {#if r.status === "discontinued"}<span class="small block">{t.stDiscontinuedNote}</span>{/if}
                      {/if}
                    </td>
                    <td data-label={t.colForm}>{[r.form, r.route].filter(Boolean).map(word).join(", ")}{#if str(r.row.strength)}<span class="small block" lang="en">{str(r.row.strength)}</span>{/if}</td>
                    <td data-label={t.colReview}>
                      {#if rv.length === 0}
                        <span class="small">{t.noneOpen}</span>
                      {:else}
                        <ul class="plainlist">
                          {#each rv as x, i (i)}
                            <li>
                              {#if x.unresolved}<span class="status-text st-gap" data-testid="unresolved"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{x.text}</span>{:else}{x.text}{/if}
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
              <p class="mt btns"><button type="button" class="btn btn-2 btn-sm" onclick={previewReferral} disabled={refBusy} data-testid="export-referral">{t.refButton}</button></p>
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
                  <dd>{#if referral.rows.length}<ul class="plainlist">{#each referral.rows as r, i (i)}<li>{countryName(str(r.country))}, <span class="ident" lang="en">{str(r.authority)}</span>, {kindName(str(r.kind))}, {str(r.status)}</li>{/each}</ul>{:else}{t.refNone}{/if}</dd>
                  <dt>{t.refTasks}</dt>
                  <dd>{#if referral.tasks.length}<ul class="plainlist">{#each referral.tasks as x (x.id)}<li lang="en">{x.label}{#if x.owner} ({x.owner}){/if}</li>{/each}</ul>{:else}{t.refNone}{/if}</dd>
                  <dt>{t.refSources}</dt>
                  <dd>{#if referral.sources.length}<ul class="plainlist">{#each referral.sources as s, i (i)}<li class="ident" lang="en">{sourceName(s)}</li>{/each}</ul>{:else}{t.refNone}{/if}</dd>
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
            <table class="rows">
              <thead><tr><th scope="col">{t.sourceHead}</th><th scope="col">{t.locatorHead}</th><th scope="col">{t.coverageHead}</th><th scope="col">SHA-256</th></tr></thead>
              <tbody>
                {#each view.sources as s (s.sourceId + s.locator + s.sha256)}
                  <tr><td data-label={t.sourceHead} class="source-id"><SourceCell source={s} /></td><td data-label={t.locatorHead} class="locator" lang="en">{s.locator}</td><td data-label={t.coverageHead}>{coverageLabel(lang, s as RichSource) || t.coverageNone}</td><td data-label="SHA-256" class="hash">{s.sha256}</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      </details>
    {/if}
  {/if}
{/if}

{#snippet tile(key: string, rows: Reg[])}
  {@const r = rows[0]}
  {@const st = statusOf(r)}
  {@const rv = reviews(r).filter((x) => x.unresolved)}
  <button type="button" class="tile" class:on={selected === key} aria-pressed={selected === key} aria-label={fill(t.select, { what: `${countryName(r.country)}, ${r.authority}, ${kindName(r.kind)}, ${st.text}, ${fill(t.recordCount, { n: rows.length })}` })} onclick={() => pick(key, r.id)} data-testid="map-tile" data-country={r.country}>
    <span class="tc">{countryName(r.country)}</span>
    <span class="ta" lang="en">{r.authority}</span>
    <span class="tk">{kindName(r.kind)}</span>
    <span class="status-text {st.tone === 'ok' ? 'st-ok' : st.tone === 'neutral' ? 'st-neutral' : 'st-gap'}">{st.text}</span>
    {#if rows.length > 1}<span class="small">{fill(t.recordCount, { n: rows.length })}</span>{/if}
    {#if selected === key}<span class="selected-note">{t.selected}</span>{/if}
    {#each rv as x, i (i)}<span class="tu"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{x.text}</span>{/each}
  </button>
{/snippet}

<SourceDrawer open={drawer !== null} {lang} heading={drawer?.heading ?? ""} entries={drawer?.entries ?? []} trigger={drawer?.trigger ?? null} onclose={() => (drawer = null)} />

<style>
  .scope-line { margin: var(--s2) 0 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s1) var(--s3); font-size: var(--t-md); }
  .ident { overflow-wrap: anywhere; }
  .scope-line a { font-weight: 600; }
  .scope-line a:focus-visible, details > summary:focus-visible, .cite:focus-visible, .tile:focus-visible, .btn:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .small, .panel-meta, .empty, .state, .field-msg { font-size: var(--t-md); }
  .twrap { overflow-x: auto; }
  .twrap:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .cite { white-space: nowrap; min-height: 32px; font-size: var(--t-md); font-weight: 600; }
  .btn-sm { min-height: 40px; font-size: var(--t-md); }
  .block { display: block; }
  .mt5 { margin-top: var(--s5); }

  .status-block { margin-top: var(--s4); max-width: 88ch; padding: var(--s3) 0 var(--s4); border-top: 2px solid var(--ink); border-bottom: 1px solid var(--line); }
  .status-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s2) var(--s3); }
  .status-head h2 { margin: 0; font-size: var(--t-lg); color: var(--head); }
  .status-meta { color: var(--muted); font-size: var(--t-md); }
  .status-warn { display: flex; gap: var(--s2); align-items: flex-start; margin: var(--s3) 0 0; padding: var(--s2) 0; border-top: 1px solid var(--amber-line); border-bottom: 1px solid var(--amber-line); color: var(--amber); font-size: var(--t-md); font-weight: 700; }
  .status-warn .icon { flex: none; width: 18px; height: 18px; margin-top: 3px; }
  .status-line { margin: var(--s3) 0 0; font-size: var(--t-md); }
  .status-key { font-weight: 700; color: var(--head); }
  .chip-gap { color: var(--amber); font-weight: 700; }
  .src-summary { margin: var(--s2) 0 0; font-size: var(--t-md); }
  .src-summary > div { display: grid; grid-template-columns: minmax(150px, 22%) minmax(0, 1fr); gap: var(--s4); padding: 6px 0; border-top: 1px solid var(--line); }
  .src-summary > div:first-child { border-top: 0; }
  .src-summary dt { margin: 0; font-weight: 600; color: var(--muted); }
  .src-summary dd { margin: 0; min-width: 0; overflow-wrap: break-word; }
  .num { font-variant-numeric: tabular-nums; }
  .jur-list { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 2px var(--s4); }
  .jur-list li { padding: 0; }
  @media (max-width: 560px) {
    .src-summary > div { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  }

  .qualification { display: flex; gap: var(--s2); align-items: flex-start; max-width: 80ch; margin: var(--s3) 0 0; padding: var(--s2) 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); background: transparent; color: var(--ink); font-size: var(--t-md); font-weight: 600; }
  .qualification .icon { flex: none; margin-top: 3px; width: 18px; height: 18px; }
  .howto { margin-top: var(--s3); max-width: 88ch; }
  .howto > summary, .basis > summary { cursor: pointer; min-height: 32px; font-size: var(--t-md); font-weight: 600; color: var(--head); }
  .howto-body { padding-top: var(--s2); max-width: 80ch; }
  .howto-body p { margin: 0 0 var(--s2); font-size: var(--t-md); }

  .legal-note { display: flex; gap: var(--s2); align-items: flex-start; max-width: 80ch; margin: 0; padding: var(--s2) 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); background: transparent; color: var(--ink); font-size: var(--t-md); font-weight: 600; }
  .legal-note .icon { flex: none; margin-top: 3px; }
  .btns { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .refbox { border-top: 1px solid var(--line); padding-top: var(--s3); }
  .kv { display: grid; grid-template-columns: minmax(96px, 24%) minmax(0, 1fr); gap: 4px var(--s3); font-size: var(--t-md); }
  .kv dt { color: var(--muted); font-size: var(--t-md); font-weight: 600; padding-top: 2px; }
  .kv dd { overflow-wrap: anywhere; min-width: 0; }
  @media (max-width: 560px) { .kv { grid-template-columns: minmax(0, 1fr); } }

  .status-text { display: inline-flex; align-items: center; gap: 4px; font-size: var(--t-md); font-weight: 600; line-height: 1.45; }
  .status-text .icon { flex: none; width: 16px; height: 16px; }
  .st-gap { color: var(--amber); }
  .st-ok { color: var(--green); }
  .st-neutral { color: var(--ink-2); }
  .plainlist li { padding: 2px 0; overflow-wrap: break-word; }
  .cov { font-size: var(--t-md); color: var(--head); margin-top: var(--s3); }

  table.rows { width: 100%; border-collapse: collapse; font-size: var(--t-md); }
  table.rows thead th { padding: 8px 10px; text-align: left; vertical-align: bottom; font-weight: 700; color: var(--head); border-top: 2px solid var(--ink); border-bottom: 1px solid var(--ink); }
  table.rows tbody td { padding: 10px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--line); }
  table.rows tbody tr:last-child td { border-bottom: 2px solid var(--ink); }
  .rows td { min-width: 0; overflow-wrap: break-word; }
  .source-id, .locator, .hash { overflow-wrap: anywhere; }
  .hash { font-size: var(--t-xs); }
  tr.sel td { background: var(--select); }
  .basis code { font-size: var(--t-xs); overflow-wrap: anywhere; }
  .basis table.rows th, .basis table.rows td { font-size: var(--t-md); }
  .basis table.rows th { text-align: center; font-weight: 700; }
  .basis table.rows td.hash { font-size: var(--t-xs); }

  .map { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: var(--s4); margin-top: var(--s3); align-items: start; }
  .grp { display: grid; gap: var(--s2); min-width: 0; }
  .grp.region { border: 1.5px dashed var(--ctl); border-radius: var(--r-panel); padding: var(--s3); }
  .grp.other { grid-column: 1 / -1; }
  .gh { font-size: var(--t-md); font-weight: 700; color: var(--muted); margin: 0; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: var(--s2); }
  .tile { display: grid; gap: 4px; align-content: start; justify-items: start; text-align: left; min-width: 0; padding: var(--s3); border: 1px solid var(--ctl); border-radius: var(--r-control); background: var(--surface); color: var(--ink); cursor: pointer; font-family: inherit; font-size: var(--t-md); }
  .tile:hover { background: var(--surface-2); }
  .tile.on { background: var(--select); border-color: var(--link); }
  .tc { font-weight: 700; color: var(--head); overflow-wrap: break-word; }
  .ta { font-size: var(--t-md); font-weight: 600; color: var(--ink-2); overflow-wrap: break-word; }
  .tk { font-size: var(--t-md); color: var(--muted); }
  .selected-note { font-size: var(--t-md); font-weight: 700; color: var(--link); }
  .tu { display: flex; gap: 6px; align-items: flex-start; font-size: var(--t-md); font-weight: 600; color: var(--amber); }
  .tu .icon { flex: none; width: 16px; height: 16px; margin-top: 3px; }

  @media (max-width: 900px) { .map { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 640px) {
    .rows thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr, .rows td { display: block; width: 100%; }
    .rows tbody tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
    .rows tbody td, table.rows tbody tr:last-child td { border: 0; padding: 4px var(--s4); }
    .rows td::before { content: attr(data-label); display: block; font-size: var(--t-md); font-weight: 600; color: var(--muted); }
    tr.sel td { background: transparent; }
    tr.sel { background: var(--select); }
  }
</style>
