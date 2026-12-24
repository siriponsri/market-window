<script lang="ts">
  import SourceCell from "../SourceCell.svelte";
  import PageHeader from "../../PageHeader.svelte";
  import type { ProjectedRow } from "../../../lib/g3/index.ts";
  import type { ViewProps } from "../a/ModuleHost.svelte";
  import { formatDay } from "../../../lib/dates.ts";
  import { drugHash, drugName, moduleShown, returnToOverview, tr } from "../../../lib/state.svelte.ts";
  import SourceDrawer, { sourcesFor, type DrawerEntry, type RichSource } from "./SourceDrawer.svelte";
  import UsListings, { exclusivitiesOf, isUsListing, patentsOf } from "./UsListings.svelte";

  let { model, lang, drugId, target = "" }: ViewProps = $props();

  const S = {
    en: {
      title: "Patent",
      lede: "A US patent grant, followed to its family lead, followed to a Thai member lookup. Each step shows what a public source recorded and what is still unresolved. A Thai status or registration is never inferred from a US record.",
      answerTitle: "What is recorded",
      answerMeta: "Records, not conclusions",
      answerSentence: "Every lead below starts from a US grant. The Thai step is a lookup that has not been settled: the national registers were blocked or not searched, so no Thai patent number, status or registration is shown.",
      scopeSummary: "This view holds {leads} {leadNoun} across {cases} {caseNoun}, as of {date}, edition {ed}.",
      leadOne: "US grant lead",
      leadMany: "US grant leads",
      caseOne: "case",
      caseMany: "cases",
      scopeThaiOpen: "Thai lookups unresolved: {open} of {total}. No Thai patent number, patent status or registration is shown.",
      scopeThaiNoLookup: "No Thai member lookup is recorded for this case.",
      scopeEmpty: "As of {date}, edition {ed}, no patent row is recorded for this evidence date.",
      dataStatus: "Data status",
      boundary: "Decision support only. Qualified counsel determines freedom to operate. Listed dates are as published and are not a statement of when any right ends.",
      fixtureChip: "Fixture rows present (synthetic), not live coverage",
      replayChip: "Pinned development replay, scoped. Registry searches blocked or not submitted",
      back: "Back to the dossier",
      caseLabel: "Case",
      factLeads: "US grant leads",
      factLeadsSub: "distinct US publications listed",
      factCases: "Cases",
      factCasesSub: "one case per drug in this replay",
      factOpen: "Thai lookups unresolved",
      factOpenSub: "patent status and registration both open",
      factTh: "Thai publication numbers recorded",
      factThSub: "none is invented",
      casesTitle: "Timeline by case",
      casesMeta: "US grant, then family lead, then Thai member lookup",
      caseSummary: "Case {id}: {n} US grant leads",
      stepGrant: "1. US grant",
      stepFamily: "2. Family lead",
      stepThai: "3. Thai member lookup",
      publication: "Publication",
      kind: "Kind",
      grantDate: "Grant date",
      priority: "Priority references",
      priorityDate: "No priority date is recorded in the pinned evidence.",
      noPriority: "No priority reference recorded",
      familyId: "Family ID",
      familyIdNone: "Not recorded in the pinned evidence",
      leadId: "Family lead",
      wo: "WO publications",
      woNone: "None recorded",
      others: "Other indexed members",
      othersNone: "None recorded",
      familyDetail: "Family details",
      assignee: "Recorded assignee",
      assigneeNone: "Not recorded in the pinned evidence",
      constraints: "Listed constraints",
      constraintsNone: "No Orange Book listing recorded for this grant",
      constraintLine: "Patent {n}: {rows} listing rows, listed {from} to {to}",
      constraintLineOne: "Patent {n}: {rows} listing rows, listed {from}",
      useCodes: "use codes {c}",
      thaiUnresolved: "Unresolved lookup",
      thaiNumber: "Thai publication number",
      thaiNumberNone: "Not recorded, none shown",
      thaiPatent: "Thai patent status",
      thaiReg: "Thai registration",
      unresolved: "Unresolved",
      thaiNoLookup: "No Thai lookup row is listed for this grant.",
      scope: "Search scope",
      scopeHead: "Authority",
      scopeQuery: "Query",
      scopeDisp: "Disposition",
      blocked: "Blocked, not submitted",
      other: "As recorded",
      searchScopeNote: "A blocked or unsubmitted search settles nothing. A miss on a sampled, truncated or blocked source is not evidence of absence.",
      source: "Source",
      sourceFor: "Source for {what}",
      noRowSource: "No source",
      familySource: "Family record",
      listingSource: "Orange Book listing",
      tableTitle: "Table of all leads",
      tableMeta: "Same records as the timeline",
      tableRegion: "{what}. Scroll sideways to read every column.",
      colCase: "Case",
      colGrant: "US grant",
      colFamily: "Priority and family",
      colAssignee: "Recorded assignee",
      colConstraints: "Listed constraints",
      colThai: "Thai lookup",
      colSource: "Source",
      revTitle: "Listed date and editions",
      revMeta: "A superseding edition changes the timeline",
      editionDetail: "Edition detail and source",
      revNote: "Choose an edition to read its row. The earlier edition keeps its original date, labelled by edition.",
      revChoose: "Edition shown",
      revCurrent: "Current edition",
      revEarlier: "Earlier edition",
      revRowFor: "Listed date in {ed}",
      revChange: "The listed date changed from {a} in {ea} to {b} in {eb}.",
      revNoPrior: "No earlier edition is recorded for this row.",
      revDateRole: "Date role",
      revSynthetic: "Fictional fixture row",
      listedLede: "The US patents and exclusivities that FDA lists for this drug's own applications, with the dates and scope that each applicant reported. A Thai status is never inferred from a US record.",
      listedSummary: "FDA lists {p} {patents} and {x} {exclusivities} for this drug's own US applications, in the Orange Book edition of {ed}.",
      patentOne: "US patent",
      patentMany: "US patents",
      exclusivityOne: "US exclusivity",
      exclusivityMany: "US exclusivities",
      listedThai: "No Thai patent search is recorded for this drug, so its patent position in Thailand is unknown.",
      listedCopy: "Applicants report the dates and FDA publishes them without checking them. A listing does not say whether a patent is valid or would be infringed.",
      factPatents: "US patents listed",
      factExclusivities: "US exclusivities listed",
      factAhead: "{n} with a date that has not passed",
      factLastPatent: "Latest listed patent expiry",
      factLastPatentSub: "without listings that have a removal request",
      factLastExclusivity: "Latest listed exclusivity end",
      factLastExclusivitySub: "a separate right from patents",
      tasksTitle: "Open tasks",
      noTasks: "No open task for this view.",
      basisTitle: "Edition and sources",
      edition: "Edition",
      asOf: "as of",
      sourceHead: "Source",
      locatorHead: "Locator",
      noSources: "No source is listed for this view.",
      empty: "No patent rows for this evidence date. Nothing is estimated.",
      statusUnavailable: "This view is unavailable for this edition. Nothing is shown.",
      statusIncompatible: "The installed edition is not compatible with the base pack, so the view stays closed.",
      statusPartial: "Only part of the patent evidence is available for this edition.",
      noReader: "The Patent reader is not installed in this build. Nothing is shown, so nothing here can be mistaken for a result.",
      failed: "Patent could not be read.",
      loading: "Loading Patent",
    },
    th: {
      title: "สิทธิบัตร",
      lede: "สิทธิบัตรที่สหรัฐฯ ออกให้ ตามไปยังผู้นำกลุ่มสิทธิบัตรในตระกูลเดียวกัน แล้วตามต่อไปยังการค้นหาสมาชิกในไทย แต่ละขั้นแสดงสิ่งที่แหล่งสาธารณะบันทึกไว้และสิ่งที่ยังไม่ได้ข้อสรุป สถานะหรือการขึ้นทะเบียนในไทยไม่เคยถูกอนุมานจากระเบียนของสหรัฐฯ",
      answerTitle: "สิ่งที่บันทึกไว้",
      answerMeta: "เป็นบันทึก ไม่ใช่ข้อสรุป",
      answerSentence: "ทุกรายการด้านล่างเริ่มจากสิทธิบัตรที่สหรัฐฯ ออกให้ ขั้นของไทยเป็นการค้นหาที่ยังไม่ได้ข้อสรุป เพราะทะเบียนของชาติถูกปิดกั้นหรือยังไม่ได้ค้น จึงไม่แสดงเลขสิทธิบัตร สถานะ หรือการขึ้นทะเบียนของไทย",
      scopeSummary: "มุมมองนี้มีสิทธิบัตรสหรัฐฯ ที่เป็นจุดเริ่มต้น {leads} {leadNoun} ใน {cases} {caseNoun} ณ วันที่ {date} รุ่น {ed}",
      leadOne: "รายการ",
      leadMany: "รายการ",
      caseOne: "กรณี",
      caseMany: "กรณี",
      scopeThaiOpen: "การค้นหาในไทยที่ยังไม่ได้ข้อสรุป: {open} จาก {total} รายการ ไม่แสดงเลขสิทธิบัตร สถานะสิทธิบัตร หรือการขึ้นทะเบียนของไทย",
      scopeThaiNoLookup: "ไม่มีการบันทึกการค้นหาสมาชิกในไทยสำหรับกรณีนี้",
      scopeEmpty: "ณ วันที่ {date} รุ่น {ed} ไม่มีแถวสิทธิบัตรที่บันทึกไว้สำหรับวันที่หลักฐานนี้",
      dataStatus: "สถานะข้อมูล",
      boundary: "ใช้สนับสนุนการตัดสินใจเท่านั้น ที่\u2060ปรึกษา\u2060กฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ วันที่ที่แสดงเป็นไปตามที่เผยแพร่ ไม่ใช่การระบุว่าสิทธิใดสิ้นสุดเมื่อใด",
      fixtureChip: "มีแถวตัวอย่างสมมติ ไม่ใช่ความครอบคลุมจริง",
      replayChip: "ชุดย้อนรอยสำหรับพัฒนาที่ตรึงไว้ เฉพาะขอบเขตที่กำหนด การค้นทะเบียนถูกปิดกั้นหรือยังไม่ได้ส่งค้น",
      back: "กลับไปแฟ้มข้อมูลยา",
      caseLabel: "กรณี",
      factLeads: "สิทธิบัตรสหรัฐฯ ที่เป็นจุดเริ่มต้น",
      factLeadsSub: "นับเอกสารเผยแพร่ของสหรัฐฯ ที่ไม่ซ้ำกัน",
      factCases: "กรณี",
      factCasesSub: "หนึ่งกรณีต่อหนึ่งยาในชุดย้อนรอยนี้",
      factOpen: "การค้นหาในไทยที่ยังไม่ได้ข้อสรุป",
      factOpenSub: "สถานะสิทธิบัตรและการขึ้นทะเบียนยังเปิดอยู่ทั้งสองอย่าง",
      factTh: "เลขเผยแพร่ของไทยที่บันทึกไว้",
      factThSub: "ไม่มีการสร้างเลขขึ้นเอง",
      casesTitle: "ไทม์ไลน์ตามกรณี",
      casesMeta: "สิทธิบัตรสหรัฐฯ แล้วผู้นำตระกูล แล้วการค้นสมาชิกในไทย",
      caseSummary: "กรณี {id}: สิทธิบัตรสหรัฐฯ {n} รายการ",
      stepGrant: "1. สิทธิบัตรสหรัฐฯ",
      stepFamily: "2. ผู้นำตระกูลสิทธิบัตร",
      stepThai: "3. ค้นสมาชิกในไทย",
      publication: "เลขเผยแพร่",
      kind: "ประเภท",
      grantDate: "วันที่ออกสิทธิบัตร",
      priority: "การอ้างสิทธิในวันก่อน",
      priorityDate: "หลักฐานที่ตรึงไว้ไม่มีวันที่ยื่นก่อน",
      noPriority: "ไม่ได้บันทึกการอ้างสิทธิในวันก่อน",
      familyId: "รหัสตระกูล",
      familyIdNone: "ไม่ได้บันทึกไว้ในหลักฐานที่ตรึงไว้",
      leadId: "ผู้นำตระกูล",
      wo: "เอกสาร WO",
      woNone: "ไม่มีที่บันทึกไว้",
      others: "สมาชิกอื่นที่จัดทำดัชนีไว้",
      othersNone: "ไม่มีที่บันทึกไว้",
      familyDetail: "รายละเอียดตระกูลสิทธิบัตร",
      assignee: "ผู้รับโอนที่บันทึกไว้",
      assigneeNone: "ไม่ได้บันทึกไว้ในหลักฐานที่ตรึงไว้",
      constraints: "ข้อจำกัดที่ขึ้นบัญชีไว้",
      constraintsNone: "ไม่มีรายการ Orange Book สำหรับสิทธิบัตรนี้",
      constraintLine: "สิทธิบัตร {n}: {rows} แถวรายการ ขึ้นบัญชีเมื่อ {from} ถึง {to}",
      constraintLineOne: "สิทธิบัตร {n}: {rows} แถวรายการ ขึ้นบัญชีเมื่อ {from}",
      useCodes: "รหัสการใช้ {c}",
      thaiUnresolved: "การค้นหาที่ยังไม่ได้ข้อสรุป",
      thaiNumber: "เลขเผยแพร่ของไทย",
      thaiNumberNone: "ไม่ได้บันทึก จึงไม่แสดง",
      thaiPatent: "สถานะสิทธิบัตรในไทย",
      thaiReg: "การขึ้นทะเบียนในไทย",
      unresolved: "ยังไม่ได้ข้อสรุป",
      thaiNoLookup: "ไม่มีแถวค้นหาในไทยสำหรับสิทธิบัตรนี้",
      scope: "ขอบเขตการค้น",
      scopeHead: "หน่วยงาน",
      scopeQuery: "คำค้น",
      scopeDisp: "ผลการดำเนินการ",
      blocked: "ถูกปิดกั้น ไม่ได้ส่งค้น",
      other: "ตามที่บันทึก",
      searchScopeNote: "การค้นที่ถูกปิดกั้นหรือยังไม่ได้ส่งค้นไม่ได้ข้อสรุปใด การไม่พบจากแหล่งที่สุ่มตัวอย่าง ถูกตัดทอน หรือถูกปิดกั้น ไม่ใช่หลักฐานว่าไม่มี",
      source: "แหล่งที่มา",
      sourceFor: "แหล่งที่มาของ {what}",
      noRowSource: "ไม่มีแหล่งที่มา",
      familySource: "ระเบียนตระกูลสิทธิบัตร",
      listingSource: "รายการ Orange Book",
      tableTitle: "ตารางสิทธิบัตรทั้งหมด",
      tableMeta: "ระเบียนเดียวกับไทม์ไลน์",
      tableRegion: "{what} เลื่อนไปทางข้างเพื่ออ่านทุกคอลัมน์",
      colCase: "กรณี",
      colGrant: "สิทธิบัตรสหรัฐฯ",
      colFamily: "วันก่อนและตระกูล",
      colAssignee: "ผู้รับโอนที่บันทึกไว้",
      colConstraints: "ข้อจำกัดที่ขึ้นบัญชีไว้",
      colThai: "การค้นในไทย",
      colSource: "แหล่งที่มา",
      revTitle: "วันที่ขึ้นบัญชีและรุ่นข้อมูล",
      revMeta: "รุ่นที่แทนที่ทำให้ไทม์ไลน์เปลี่ยน",
      editionDetail: "รายละเอียดรุ่นข้อมูลและแหล่งที่มา",
      revNote: "เลือกรุ่นเพื่ออ่านแถวของรุ่นนั้น รุ่นก่อนหน้ายังคงวันที่เดิมไว้ พร้อมระบุรุ่น",
      revChoose: "รุ่นที่แสดง",
      revCurrent: "รุ่นปัจจุบัน",
      revEarlier: "รุ่นก่อนหน้า",
      revRowFor: "วันที่ขึ้นบัญชีในรุ่น {ed}",
      revChange: "วันที่ขึ้นบัญชีเปลี่ยนจาก {a} ในรุ่น {ea} เป็น {b} ในรุ่น {eb}",
      revNoPrior: "ไม่มีรุ่นก่อนหน้าที่บันทึกไว้สำหรับแถวนี้",
      revDateRole: "บทบาทของวันที่",
      revSynthetic: "แถวตัวอย่างสมมติ",
      listedLede: "สิทธิบัตรและสิทธิผูกขาดตลาดของสหรัฐฯ ที่ FDA ขึ้นบัญชีไว้สำหรับคำขอของยานี้ พร้อมวันที่และขอบเขตตามที่ผู้ยื่นคำขอแจ้ง สถานะในไทยไม่เคยถูกอนุมานจากระเบียนของสหรัฐฯ",
      listedSummary: "FDA ขึ้นบัญชี{patents} {p} รายการ และ{exclusivities} {x} รายการ สำหรับคำขอของยานี้ ใน Orange Book รุ่นวันที่ {ed}",
      patentOne: "สิทธิบัตรสหรัฐฯ",
      patentMany: "สิทธิบัตรสหรัฐฯ",
      exclusivityOne: "สิทธิผูกขาดตลาด",
      exclusivityMany: "สิทธิผูกขาดตลาด",
      listedThai: "ไม่มีการบันทึกการค้นสิทธิบัตรไทยของยานี้ จึงยังไม่ทราบสถานะสิทธิบัตรในไทย",
      listedCopy: "ผู้ยื่นคำขอเป็นผู้แจ้งวันที่ และ FDA เผยแพร่โดยไม่ได้ตรวจสอบ การขึ้นบัญชีไม่ได้บอกว่าสิทธิบัตรมีผลสมบูรณ์หรือไม่ หรือจะมีการละเมิดหรือไม่",
      factPatents: "สิทธิบัตรสหรัฐฯ ที่ขึ้นบัญชี",
      factExclusivities: "สิทธิผูกขาดตลาดที่ขึ้นบัญชี",
      factAhead: "ยังไม่เลยวันที่ตามบัญชี {n} รายการ",
      factLastPatent: "วันสิ้นอายุสิทธิบัตรที่ไกลที่สุด",
      factLastPatentSub: "ไม่รวมรายการที่มีคำขอถอนออกจากบัญชี",
      factLastExclusivity: "วันสิ้นสุดสิทธิผูกขาดที่ไกลที่สุด",
      factLastExclusivitySub: "เป็นสิทธิที่แยกจากสิทธิบัตร",
      tasksTitle: "งานที่ยังเปิดอยู่",
      noTasks: "ไม่มีงานที่เปิดอยู่สำหรับมุมมองนี้",
      basisTitle: "รุ่นข้อมูลและแหล่งที่มา",
      edition: "รุ่น",
      asOf: "ณ วันที่",
      sourceHead: "แหล่งที่มา",
      locatorHead: "ตำแหน่งอ้างอิง",
      noSources: "ไม่มีแหล่งที่มาที่ระบุสำหรับมุมมองนี้",
      empty: "ไม่มีแถวสิทธิบัตรสำหรับวันที่หลักฐานนี้ จึงไม่มีการประมาณค่า",
      statusUnavailable: "มุมมองนี้ไม่พร้อมใช้งานสำหรับรุ่นข้อมูลนี้ จึงไม่แสดงข้อมูล",
      statusIncompatible: "รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก มุมมองนี้จึงปิดไว้",
      statusPartial: "หลักฐานด้านสิทธิบัตรพร้อมใช้งานเพียงบางส่วนสำหรับรุ่นข้อมูลนี้",
      noReader: "รุ่นนี้ยังไม่ได้ติดตั้งตัวอ่านข้อมูลสิทธิบัตร จึงไม่แสดงข้อมูล และไม่มีสิ่งใดที่จะถูกเข้าใจผิดว่าเป็นผลลัพธ์",
      failed: "ไม่สามารถอ่านข้อมูลสิทธิบัตรได้",
      loading: "กำลังโหลดข้อมูลสิทธิบัตร",
    },
  };
  const t = $derived(S[lang]);
  // Task labels come from the reader in English.
  const TASK_TH: Record<string, string> = {
    "Verify the Thai patent record": "ยืนยันระเบียนสิทธิบัตรไทย",
    "Verify Thai registration with Thai FDA": "ยืนยันการขึ้นทะเบียนยากับ อย. ไทย",
  };
  const OWNER_TH: Record<string, string> = { "Patent analyst": "นักวิเคราะห์สิทธิบัตร", "Regulatory affairs": "งานกำกับดูแลด้านทะเบียน" };
  const taskText = (v: string) => (lang === "th" ? (TASK_TH[v] ?? v) : v);
  const ownerText = (v: string) => (lang === "th" ? (OWNER_TH[v] ?? v) : v);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const nonEmpty = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v : null);
  const day = (v: string) => (/^\d{4}-\d{2}-\d{2}/.test(v) ? formatDay(v.slice(0, 10), lang) : v);
  // The publication number can already carry its kind code. Show the number once and the kind beside it.
  const pubBase = (g: ProjectedRow) => {
    const n = str(g.publicationNumber);
    const k = str(g.kindCode);
    return k && n.endsWith(k) ? n.slice(0, -k.length) : n;
  };
  const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

  const view = $derived(model.status === "ready" ? model.view : null);
  const allSources = $derived((view?.sources ?? []) as RichSource[]);
  const rows = $derived<ProjectedRow[]>(view?.rows ?? []);
  const grants = $derived(rows.filter((r) => r.kind === "usGrant"));
  const lookups = $derived(rows.filter((r) => r.kind === "thaiLookup"));
  const revisions = $derived(rows.filter((r) => r.kind === "listedConstraintRevision"));
  const listings = $derived(rows.filter(isUsListing));
  const patents = $derived(patentsOf(listings));
  const exclusivities = $derived(exclusivitiesOf(listings));
  // Most drugs have FDA listings only, without a US grant record or a Thai lookup.
  const listedOnly = $derived(listings.length > 0 && grants.length === 0 && lookups.length === 0);
  const listingEdition = $derived(allSources.find((s) => arr(listings[0]?.sourceIds).includes(s.sourceId))?.edition ?? "");
  const viewDate = $derived(str(view?.edition.asOf));
  const lastPatent = $derived(patents.map((p) => p.keptDate).sort().at(-1) ?? "");
  const lookupOf = (g: ProjectedRow) => {
    const id = str((g.family as Record<string, unknown> | undefined)?.thaiLookupId);
    return lookups.find((l) => l.id === id);
  };

  interface Family { leadId: string; familyId: string | null; priorityLinks: string[]; wo: string[]; others: string[] }
  const familyOf = (g: ProjectedRow): Family => {
    const f = (g.family ?? {}) as Record<string, unknown>;
    return { leadId: str(f.leadId), familyId: nonEmpty(f.familyId) ?? (typeof f.familyId === "number" ? String(f.familyId) : null), priorityLinks: arr(f.priorityLinks), wo: arr(f.woPublications), others: arr(f.otherIndexedMembers) };
  };

  interface Group { number: string; rows: number; from: string; to: string; codes: string[] }
  function constraintGroups(g: ProjectedRow): Group[] {
    const list = Array.isArray(g.listedConstraints) ? (g.listedConstraints as Record<string, unknown>[]) : [];
    const map = new Map<string, Group>();
    for (const c of list) {
      const number = str(c.listedPatentNumber);
      const d = str(c.listedDate);
      const code = str(c.useCode);
      const cur = map.get(number) ?? { number, rows: 0, from: d, to: d, codes: [] };
      cur.rows += 1;
      if (d && (!cur.from || d < cur.from)) cur.from = d;
      if (d && d > cur.to) cur.to = d;
      if (code && !cur.codes.includes(code)) cur.codes.push(code);
      map.set(number, cur);
    }
    return [...map.values()];
  }
  const constraintText = (c: Group) =>
    (c.from === c.to || !c.to ? fill(t.constraintLineOne, { n: c.number, rows: c.rows, from: day(c.from) }) : fill(t.constraintLine, { n: c.number, rows: c.rows, from: day(c.from), to: day(c.to) })) +
    (c.codes.length ? `. ${fill(t.useCodes, { c: c.codes.join(", ") })}` : "");

  interface Case { drugId: string; grants: ProjectedRow[]; lookup: ProjectedRow | undefined }
  const cases = $derived.by<Case[]>(() => {
    const ids = [...new Set([...grants, ...lookups].map((r) => str(r.drugId)))].sort();
    return ids.map((id) => ({ drugId: id, grants: grants.filter((g) => g.drugId === id), lookup: lookups.find((l) => l.drugId === id) }));
  });
  const unresolvedCount = $derived(lookups.filter((l) => l.patentStatus === "unresolved" && l.registrationStatus === "unresolved").length);
  const thNumbers = $derived(lookups.filter((l) => nonEmpty(l.publicationNumber)).length);

  const AUTH: Record<string, string> = { wipo: "WIPO PATENTSCOPE", asean: "ASEAN IP Register", dip: "DIP Thailand", ndi: "Thai FDA NDI" };
  interface Scope { key: string; issuer: string; query: string; disposition: string; sourceId: string }
  const scopeOf = (l: ProjectedRow | undefined): Scope[] => {
    const s = (l?.searchScope ?? {}) as Record<string, Record<string, unknown>>;
    return Object.entries(s).map(([key, v]) => ({ key, issuer: str(v.issuer) || AUTH[key] || key, query: str(v.query), disposition: str(v.disposition), sourceId: str(v.sourceId) }));
  };
  const isBlocked = (d: string) => /^blocked/i.test(d);

  // Edition switch for a revised listed date.
  let which = $state<"current" | "earlier">("current");
  const revSources = (r: ProjectedRow, w: "current" | "earlier") => {
    const sup = r.supersedes as Record<string, unknown> | undefined;
    if (w === "earlier" && sup) return sourcesFor([str(sup.sourceId)], allSources);
    const ids = arr(r.sourceIds).filter((id) => !sup || id !== str(sup.sourceId));
    return sourcesFor(ids, allSources);
  };

  let drawer = $state<{ heading: string; entries: DrawerEntry[]; trigger: HTMLElement | null } | null>(null);
  function openEntries(event: Event, heading: string, entries: DrawerEntry[]) {
    drawer = { heading, entries, trigger: event.currentTarget as HTMLElement };
  }
  const grantEntries = (g: ProjectedRow): DrawerEntry[] =>
    arr(g.sourceIds).map((id) => ({ label: /\/family-/.test(id) ? t.familySource : /\/ob-/.test(id) ? t.listingSource : id, sources: sourcesFor([id], allSources) }));
  const lookupEntries = (l: ProjectedRow): DrawerEntry[] =>
    scopeOf(l).map((s) => ({ label: s.issuer, sources: sourcesFor([s.sourceId], allSources) }));
  const hasSource = (r: ProjectedRow) => arr(r.sourceIds).some((id) => allSources.some((s) => s.sourceId === id));
  const syntheticSeen = $derived(rows.some((r) => r.synthetic === true) || allSources.some((s) => s.synthetic));
  const replaySeen = $derived(lookups.length > 0);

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
<p class="lede mt">{listedOnly ? t.listedLede : t.lede}</p>
{#if drugId}
  <p class="case-line"><span class="case-label">{t.caseLabel}</span> <span class="hash" lang="en">{drugName(drugId)}</span></p>
{/if}
{#if drugId}<p class="small mt"><a href={drugHash(drugId, "overview", target)} onclick={(e) => returnToOverview(e, drugId)}>{t.back}</a></p>{/if}

{#if model.status === "loading"}
  <div class="state" role="status"><h2>{t.loading}</h2></div>
{:else if model.status === "unavailable"}
  <div class="state" role="alert" data-testid="patent-unavailable">
    <p>{model.reason === "no-reader" ? t.noReader : `${t.failed} ${model.message}`}</p>
  </div>
{:else}
  {#if view && view.status !== "available"}
    <p class="notice" role="status">
      <svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>
      {#if lang === "th" && view.status === "incompatible"}
        <span>รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก <span class="keep-word">มุมมอง</span>นี้จึงปิดไว้</span>
      {:else}
        {view.status === "unavailable" ? t.statusUnavailable : view.status === "incompatible" ? t.statusIncompatible : t.statusPartial}
      {/if}
    </p>
  {/if}

  {#if view && (view.status === "available" || view.status === "partial")}
    <section class="panel answer" aria-labelledby="pt-ans-h">
      <div class="panel-head"><h2 id="pt-ans-h">{t.answerTitle}</h2><span class="panel-meta">{t.answerMeta}</span></div>
      <div class="panel-body">
        <p class="scope-lead">
          {#if rows.length === 0}
            {fill(t.scopeEmpty, { date: day(str(view.edition.asOf)), ed: str(view.edition.id) })}
          {:else if listedOnly}
            {fill(t.listedSummary, { p: patents.length, x: exclusivities.length, patents: patents.length === 1 ? t.patentOne : t.patentMany, exclusivities: exclusivities.length === 1 ? t.exclusivityOne : t.exclusivityMany, ed: day(listingEdition) })}
          {:else}
            {fill(t.scopeSummary, { leads: grants.length, cases: cases.length, leadNoun: grants.length === 1 ? t.leadOne : t.leadMany, caseNoun: cases.length === 1 ? t.caseOne : t.caseMany, date: day(str(view.edition.asOf)), ed: str(view.edition.id) })}
          {/if}
        </p>
        {#if listedOnly}
          <p class="finding">{t.listedThai}</p>
          <p class="answer-copy">{t.listedCopy}</p>
        {:else if rows.length > 0}
          {#if lookups.length === 0}
            <p class="finding">{t.scopeThaiNoLookup}</p>
          {:else}
            <p class="finding">{fill(t.scopeThaiOpen, { open: unresolvedCount, total: lookups.length })}</p>
          {/if}
          <p class="answer-copy">{t.answerSentence}</p>
        {/if}
        {#if syntheticSeen || replaySeen}
          <div class="source-status" role="note">
            <span class="status-key">{t.dataStatus}</span>
            {#if syntheticSeen}<p class="status-line">{t.fixtureChip}</p>{/if}
            {#if replaySeen}<p class="status-line">{t.replayChip}</p>{/if}
          </div>
        {/if}
        {#if listedOnly}
          <dl class="fb" data-testid="us-listing-facts">
            <div><dt>{t.factPatents}<span class="sub">{fill(t.factAhead, { n: patents.filter((p) => p.date >= viewDate).length })}</span></dt><dd class="fig">{patents.length}</dd></div>
            <div><dt>{t.factLastPatent}<span class="sub">{t.factLastPatentSub}</span></dt><dd class="fig">{lastPatent ? day(lastPatent) : "-"}</dd></div>
            <div><dt>{t.factExclusivities}<span class="sub">{fill(t.factAhead, { n: exclusivities.filter((x) => x.date >= viewDate).length })}</span></dt><dd class="fig">{exclusivities.length}</dd></div>
            <div><dt>{t.factLastExclusivity}<span class="sub">{t.factLastExclusivitySub}</span></dt><dd class="fig">{exclusivities[0] ? day(exclusivities[0].date) : "-"}</dd></div>
          </dl>
        {:else if rows.length > 0}
          <dl class="fb" data-testid="patent-facts">
            <div><dt>{t.factLeads}<span class="sub">{t.factLeadsSub}</span></dt><dd class="fig" data-testid="fact-leads">{grants.length}</dd></div>
            <div><dt>{t.factCases}<span class="sub">{t.factCasesSub}</span></dt><dd class="fig" data-testid="fact-cases">{cases.length}</dd></div>
            <div><dt>{t.factOpen}<span class="sub">{t.factOpenSub}</span></dt><dd class="fig" data-testid="fact-open">{unresolvedCount}</dd></div>
            <div><dt>{t.factTh}<span class="sub">{t.factThSub}</span></dt><dd class="fig" data-testid="fact-th">{thNumbers}</dd></div>
          </dl>
        {:else}
          <p class="empty mt" data-testid="patent-empty">{t.empty}</p>
        {/if}
        <div class="next-action">
          <h3>{t.tasksTitle}</h3>
          {#if view.openTasks.length === 0}
            <p>{t.noTasks}</p>
          {:else}
            <ul class="plainlist tasklist">{#each view.openTasks as tk (tk.id)}<li>{taskText(tk.label)}{#if tk.owner}{" "}({ownerText(tk.owner)}){/if}</li>{/each}</ul>
          {/if}
        </div>
        <p class="boundary"><svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg><span>{t.boundary}</span></p>
      </div>
    </section>

    {#if rows.length > 0}
      {#if revisions.length}
        <section class="panel mt5" aria-labelledby="pt-rev-h">
          <div class="panel-head"><h2 id="pt-rev-h">{t.revTitle}</h2><span class="panel-meta">{t.revMeta}</span></div>
          <div class="panel-body">
            {#each revisions as r (r.id)}
              {@const sup = r.supersedes as Record<string, unknown> | undefined}
              {@const cur = str(r.listedDate)}
              {@const prior = sup ? str(sup.listedDate) : ""}
              {@const curEd = str(r.evidenceEdition)}
              {@const priorEd = sup ? str(sup.edition) : ""}
              {@const shownDate = which === "earlier" && sup ? prior : cur}
              {@const shownEd = which === "earlier" && sup ? priorEd : curEd}
              <div class="rev" data-testid="revision">
                <div class="revrow" aria-live="polite">
                  <p class="row-label">{fill(t.revRowFor, { ed: shownEd })}</p>
                  <p class="bigdate" data-testid="listed-date" data-edition={shownEd}>{day(shownDate)}</p>
                  <p class="meta-line">{t.revDateRole}: <span lang="en">{str(r.dateRole)}</span>. <span lang="en" class="hash">{str(r.drugId)}</span>
                    {#if r.synthetic === true}<span class="status-plain">{t.revSynthetic}</span>{/if}</p>
                  {#if sup}<p class="chg" data-testid="revision-change"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{fill(t.revChange, { a: day(prior), ea: priorEd, b: day(cur), eb: curEd })}</p>{/if}
                </div>
                <details class="disclosure">
                  <summary>{t.editionDetail}</summary>
                  <div class="disclosure-body">
                    <p class="detail-text">{t.revNote}</p>
                    {#if sup}
                      <fieldset class="seg-f">
                        <legend>{t.revChoose}</legend>
                        <label class:on={which === "current"}><input type="radio" name="pt-ed-{r.id}" value="current" checked={which === "current"} onchange={() => (which = "current")} />{t.revCurrent}: <span lang="en">{curEd}</span></label>
                        <label class:on={which === "earlier"}><input type="radio" name="pt-ed-{r.id}" value="earlier" checked={which === "earlier"} onchange={() => (which = "earlier")} />{t.revEarlier}: <span lang="en">{priorEd}</span></label>
                      </fieldset>
                    {:else}
                      <p class="detail-text">{t.revNoPrior}</p>
                    {/if}
                    {#if revSources(r, which).length}
                      <div><button type="button" class="cite" aria-label={fill(t.sourceFor, { what: fill(t.revRowFor, { ed: shownEd }) })} onclick={(e) => openEntries(e, fill(t.revRowFor, { ed: shownEd }), [{ label: shownEd, sources: revSources(r, which) }])}>{t.source}</button></div>
                    {/if}
                  </div>
                </details>
              </div>
            {/each}
          </div>
        </section>
      {/if}

      {#if grants.length || lookups.length}
        <section class="panel mt5" aria-labelledby="pt-tl-h">
          <div class="panel-head"><h2 id="pt-tl-h">{t.casesTitle}</h2><span class="panel-meta">{t.casesMeta}</span></div>
          <div class="panel-body stackb">
            {#each cases as c (c.drugId)}
              <details class="case" open={cases.length === 1} data-case={c.drugId}>
                <summary><span lang="en" class="hash">{fill(t.caseSummary, { id: c.drugId, n: c.grants.length })}</span></summary>
                <ol class="leads">
                  {#each c.grants as g (g.id)}
                    {@const fam = familyOf(g)}
                    {@const cons = constraintGroups(g)}
                    {@const lk = lookupOf(g)}
                    <li class="lead" data-lead={g.id}>
                      <div class="step">
                        <h3>{t.stepGrant}</h3>
                        <dl class="kv">
                          <dt>{t.publication}</dt><dd class="strong hash" lang="en">{pubBase(g)}</dd>
                          <dt>{t.kind}</dt><dd lang="en">{str(g.kindCode) || "-"}</dd>
                          <dt>{t.grantDate}</dt><dd>{str(g.grantDate) ? day(str(g.grantDate)) : "-"}</dd>
                          <dt>{t.assignee}</dt><dd>{nonEmpty(g.recordedAssignee) ?? t.assigneeNone}</dd>
                        </dl>
                      </div>
                      <span class="arrow" aria-hidden="true">&rarr;</span>
                      <div class="step">
                        <h3>{t.stepFamily}</h3>
                        <p class="lead-ref"><span class="field-label">{t.leadId}</span> <span class="hash strong" lang="en">{fam.leadId || "-"}</span></p>
                        <details class="disclosure family-detail">
                          <summary>{t.familyDetail}</summary>
                          <div class="disclosure-body">
                            <dl class="kv">
                              <dt>{t.familyId}</dt><dd>{fam.familyId ?? t.familyIdNone}</dd>
                              <dt>{t.priority}</dt><dd lang="en">{fam.priorityLinks.length ? fam.priorityLinks.join(", ") : t.noPriority}<span class="detail-sub block">{t.priorityDate}</span></dd>
                              <dt>{t.wo}</dt><dd lang="en">{fam.wo.length ? fam.wo.join(", ") : t.woNone}</dd>
                              <dt>{t.others}</dt><dd lang="en">{fam.others.length ? fam.others.join(", ") : t.othersNone}</dd>
                            </dl>
                          </div>
                        </details>
                      </div>
                      <span class="arrow" aria-hidden="true">&rarr;</span>
                      <div class="step thai">
                        <h3>{t.stepThai}</h3>
                        {#if lk}
                          <p class="status-line"><span class="status-plain status-warn" data-testid="thai-unresolved">{t.thaiUnresolved}</span></p>
                          <dl class="kv">
                            <dt>{t.thaiNumber}</dt><dd data-testid="thai-number">{nonEmpty(lk.publicationNumber) ?? t.thaiNumberNone}</dd>
                            <dt>{t.thaiPatent}</dt><dd>{lk.patentStatus === "unresolved" ? t.unresolved : str(lk.patentStatus) || t.unresolved}</dd>
                            <dt>{t.thaiReg}</dt><dd>{lk.registrationStatus === "unresolved" ? t.unresolved : str(lk.registrationStatus) || t.unresolved}</dd>
                          </dl>
                        {:else}
                          <p class="detail-text">{t.thaiNoLookup}</p>
                        {/if}
                      </div>
                      <div class="lead-foot">
                        <p class="cons"><b>{t.constraints}:</b>
                          {#if cons.length === 0}{t.constraintsNone}{:else}
                            <span class="consl">{#each cons as k (k.number)}<span lang="en" class="consi">{constraintText(k)}</span>{/each}</span>
                          {/if}
                        </p>
                        {#if hasSource(g)}
                          <button type="button" class="cite" aria-label={fill(t.sourceFor, { what: str(g.publicationNumber) })} onclick={(e) => openEntries(e, str(g.publicationNumber), grantEntries(g))}>{t.source}</button>
                        {:else}<span class="small">{t.noRowSource}</span>{/if}
                      </div>
                    </li>
                  {/each}
                </ol>
                {#if c.lookup}
                  {@const sc = scopeOf(c.lookup)}
                  <div class="scope">
                    <h3>{t.scope}</h3>
                    <p class="detail-text">{t.searchScopeNote}</p>
                    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                    <div class="twrap" tabindex="0" role="region" aria-label={fill(t.tableRegion, { what: `${t.scope} ${c.drugId}` })}>
                      <table>
                        <caption class="sr-only">{t.scope} {c.drugId}</caption>
                        <thead><tr><th scope="col">{t.scopeHead}</th><th scope="col">{t.scopeQuery}</th><th scope="col">{t.scopeDisp}</th><th scope="col">{t.colSource}</th></tr></thead>
                        <tbody>
                          {#each sc as s (s.key)}
                            <tr>
                              <td lang="en">{s.issuer}</td>
                              <td lang="en" class="q">{s.query}</td>
                              <td><span class="status-plain {isBlocked(s.disposition) ? 'status-warn' : ''}">{isBlocked(s.disposition) ? t.blocked : t.other}</span><span class="trace-line" lang="en">{s.disposition}</span></td>
                              <td>{#if sourcesFor([s.sourceId], allSources).length}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: s.issuer })} onclick={(e) => openEntries(e, `${s.issuer}, ${c.drugId}`, [{ label: s.issuer, sources: sourcesFor([s.sourceId], allSources) }])}>{t.source}</button>{:else}<span class="small">{t.noRowSource}</span>{/if}</td>
                            </tr>
                          {/each}
                        </tbody>
                      </table>
                    </div>
                  </div>
                {/if}
              </details>
            {/each}
          </div>
        </section>

        <section class="panel mt5" aria-labelledby="pt-tab-h">
          <div class="panel-head"><h2 id="pt-tab-h">{t.tableTitle}</h2><span class="panel-meta">{t.tableMeta}</span></div>
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div class="twrap" tabindex="0" role="region" aria-label={fill(t.tableRegion, { what: t.tableTitle })}>
            <table class="rows" data-testid="patent-table">
              <caption class="sr-only">{t.tableTitle}</caption>
              <thead><tr>
                <th scope="col">{t.colCase}</th><th scope="col">{t.colGrant}</th><th scope="col">{t.colFamily}</th><th scope="col">{t.colAssignee}</th>
                <th scope="col">{t.colConstraints}</th><th scope="col">{t.colThai}</th><th scope="col">{t.colSource}</th>
              </tr></thead>
              <tbody>
                {#each grants as g (g.id)}
                  {@const fam = familyOf(g)}
                  {@const cons = constraintGroups(g)}
                  {@const lk = lookupOf(g)}
                  <tr data-row={g.id}>
                    <td data-label={t.colCase} class="nw"><span class="hash" lang="en">{str(g.drugId)}</span></td>
                    <td data-label={t.colGrant}><b class="hash" lang="en">{pubBase(g)}</b><span class="small block">{t.kind}: <span lang="en">{str(g.kindCode) || "-"}</span></span><span class="small block">{str(g.grantDate) ? day(str(g.grantDate)) : "-"}</span></td>
                    <td data-label={t.colFamily}><span lang="en">{fam.priorityLinks.length ? fam.priorityLinks.join(", ") : t.noPriority}</span><span class="small block">{t.familyId}: {fam.familyId ?? t.familyIdNone}</span></td>
                    <td data-label={t.colAssignee}>{nonEmpty(g.recordedAssignee) ?? t.assigneeNone}</td>
                    <td data-label={t.colConstraints}>{#if cons.length}<span lang="en">{cons.map((k) => k.number).join(", ")}</span><span class="small block">{cons.reduce((n, k) => n + k.rows, 0)}</span>{:else}{t.constraintsNone}{/if}</td>
                    <td data-label={t.colThai}>{#if lk}<span class="status-plain status-warn">{t.thaiUnresolved}</span>{:else}<span class="status-muted">{t.thaiNoLookup}</span>{/if}</td>
                    <td data-label={t.colSource}>{#if hasSource(g)}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: `${str(g.publicationNumber)} (${t.tableTitle})` })} onclick={(e) => openEntries(e, str(g.publicationNumber), grantEntries(g))}>{t.source}</button>{:else}<span class="small">{t.noRowSource}</span>{/if}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>
      {/if}

      <UsListings {patents} {exclusivities} {lang} asOf={viewDate} {drugId} {allSources} onsource={openEntries}
        ftoHref={drugId && moduleShown(drugId, "fto") ? drugHash(drugId, "fto", target) : ""} />
    {/if}

    <details class="more basis mt">
      <summary>{t.basisTitle}</summary>
      <p class="detail-text">{t.edition}: <code>{view.edition.id}</code>, {t.asOf} <code>{view.edition.asOf}</code></p>
      {#if allSources.length === 0}
        <p class="small">{t.noSources}</p>
      {:else}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="twrap" tabindex="0" role="region" aria-label={fill(t.tableRegion, { what: t.basisTitle })}>
          <table>
            <caption class="sr-only">{t.basisTitle}</caption>
            <thead><tr><th scope="col">{t.sourceHead}</th><th scope="col">{t.locatorHead}</th><th scope="col">SHA-256</th></tr></thead>
            <tbody>
              {#each allSources as s (s.sourceId + s.locator + s.sha256)}
                <tr><td><SourceCell source={s} /></td><td lang="en">{s.locator.length > 160 ? s.locator.slice(0, 160) + "..." : s.locator}</td><td class="hash">{s.sha256}</td></tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </details>
  {/if}
{/if}

<SourceDrawer open={drawer !== null} {lang} heading={drawer?.heading ?? ""} entries={drawer?.entries ?? []} trigger={drawer?.trigger ?? null} onclose={() => (drawer = null)} />

<style>
  .twrap { overflow-x: auto; }
  .twrap:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .block { display: block; }
  .mt5 { margin-top: var(--s5); }
  .notice { margin-top: var(--s4); display: flex; gap: var(--s2); align-items: flex-start; padding: 10px 12px; border: 1px solid var(--amber-line); background: var(--amber-bg); color: var(--amber); border-radius: var(--r-control); font-weight: 700; font-size: var(--t-md); line-height: 1.5; max-width: 85ch; }
  .notice .icon { flex: none; margin-top: 3px; }
  .keep-word { white-space: nowrap; }
  .case-line { margin: var(--s2) 0 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px var(--s1); font-size: var(--t-md); line-height: 1.45; color: var(--ink-2); }
  .case-label { font-weight: 700; color: var(--ink); }
  .answer { margin-top: var(--s5); }
  .scope-lead { margin: 0; font-size: var(--t-lg); line-height: 1.5; font-weight: 700; color: var(--head); max-width: 85ch; overflow-wrap: break-word; }
  .finding { margin: var(--s3) 0 0; font-size: var(--t-lg); line-height: 1.5; font-weight: 700; color: var(--amber); max-width: 85ch; }
  .answer-copy { margin: var(--s2) 0 0; font-size: var(--t-md); line-height: 1.55; color: var(--ink-2); max-width: 85ch; }
  .source-status { margin-top: var(--s4); padding-top: var(--s3); border-top: 1px solid var(--line); display: grid; gap: 2px; max-width: 85ch; }
  .status-key { font-size: var(--t-md); line-height: 1.45; font-weight: 700; color: var(--ink); }
  .status-line { margin: 0; font-size: var(--t-md); line-height: 1.5; color: var(--ink-2); }
  .status-plain { font-size: var(--t-md); line-height: 1.45; font-weight: 600; color: var(--ink-2); }
  .status-warn { color: var(--amber); font-weight: 700; }
  .status-muted { font-size: var(--t-md); line-height: 1.45; color: var(--muted); }
  .trace-line { display: block; font-size: var(--t-md); line-height: 1.45; color: var(--muted); overflow-wrap: break-word; }
  .disclosure { margin-top: var(--s2); padding-top: var(--s1); border-top: 1px solid var(--line); min-width: 0; }
  .disclosure > summary { cursor: pointer; min-height: 40px; padding: 6px 0; color: var(--link); font-size: var(--t-md); line-height: 1.45; font-weight: 600; }
  .disclosure > summary:hover { color: var(--head); }
  .disclosure-body { display: grid; gap: var(--s3); padding: var(--s1) 0 var(--s2); min-width: 0; }
  .detail-text { margin: 0; font-size: var(--t-md); line-height: 1.55; color: var(--ink-2); max-width: 85ch; }
  .detail-sub { display: block; font-size: var(--t-md); line-height: 1.45; color: var(--muted); }
  .family-detail { margin-top: 0; }
  .basis > summary { cursor: pointer; min-height: 40px; padding: 6px 0; color: var(--link); font-size: var(--t-md); line-height: 1.45; font-weight: 600; }
  .basis > summary:hover { color: var(--head); }
  .basis code { font-size: var(--t-xs); }
  .basis table { font-size: var(--t-md); }
  .plainlist li { padding: 2px 0; overflow-wrap: anywhere; }
  .cite { white-space: nowrap; font-size: var(--t-md); }
  .stackb { display: grid; gap: var(--s4); }
  .rows, .scope table { font-size: var(--t-md); }
  .rows td { min-width: 0; }
  .q { min-width: 230px; max-width: 36ch; }
  .nw { white-space: nowrap; }

  .fb { margin: var(--s4) 0 0; border-top: 2px solid var(--head); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--s5); }
  .fb > div { display: flex; justify-content: space-between; align-items: baseline; gap: var(--s3); padding: 10px 0; border-bottom: 1px solid var(--line); min-width: 0; }
  .fb dt { font-weight: 600; color: var(--ink); font-size: var(--t-md); line-height: 1.45; min-width: 0; overflow-wrap: break-word; }
  .fb dd { margin: 0; }
  .fb .sub { display: block; font-size: var(--t-md); line-height: 1.4; font-weight: 400; color: var(--muted); }
  .fb .fig { font-size: var(--t-xl); line-height: 1.1; font-weight: 700; color: var(--head); font-variant-numeric: tabular-nums; }
  .next-action { margin-top: var(--s4); padding-top: var(--s3); border-top: 1px solid var(--line); display: grid; gap: 4px; max-width: 85ch; }
  .next-action h3 { margin: 0; font-size: var(--t-md); line-height: 1.45; font-weight: 700; color: var(--head); }
  .next-action p { margin: 0; font-size: var(--t-md); line-height: 1.5; color: var(--ink); }
  .tasklist { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; font-size: var(--t-md); line-height: 1.5; font-weight: 600; color: var(--ink); }
  .boundary { margin: var(--s4) 0 0; padding-top: var(--s3); border-top: 1px solid var(--line); display: flex; gap: var(--s2); align-items: flex-start; max-width: 85ch; font-size: var(--t-md); line-height: 1.5; color: var(--ink-2); }
  .boundary .icon { flex: none; margin-top: 3px; }

  .rev { display: grid; gap: var(--s2); }
  .rev + .rev { border-top: 1px solid var(--line); padding-top: var(--s3); }
  .revrow { display: grid; gap: var(--s2); justify-items: start; min-width: 0; }
  .row-label { margin: 0; font-size: var(--t-md); line-height: 1.45; font-weight: 600; color: var(--muted); }
  .bigdate { margin: 0; font-size: var(--t-xl); line-height: 1.2; font-weight: 700; color: var(--head); font-variant-numeric: tabular-nums; }
  .meta-line { margin: 0; font-size: var(--t-md); line-height: 1.5; color: var(--ink-2); overflow-wrap: break-word; }
  .chg { margin: 0; display: flex; gap: var(--s2); align-items: flex-start; max-width: 85ch; font-size: var(--t-md); line-height: 1.5; font-weight: 600; color: var(--amber); }
  .chg .icon { flex: none; margin-top: 3px; }
  .seg-f { border: 0; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: var(--s2); min-width: 0; }
  .seg-f legend { font-size: var(--t-md); line-height: 1.45; font-weight: 700; color: var(--ink-2); padding: 0 0 var(--s2); }
  .seg-f label { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 12px; border: 1.5px solid var(--ctl); border-radius: var(--r-control); background: var(--surface); font-size: var(--t-md); line-height: 1.4; font-weight: 600; cursor: pointer; }
  .seg-f label.on { background: var(--select); border-color: var(--link); color: var(--head); }
  .seg-f label:focus-within { outline: 2px solid var(--link); outline-offset: 2px; }
  .seg-f input:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .seg-f input { accent-color: var(--link); }

  .case { border: 1px solid var(--line); border-radius: var(--r-control); min-width: 0; }
  .case > summary { cursor: pointer; padding: 10px var(--s3); font-size: var(--t-md); line-height: 1.45; font-weight: 700; color: var(--head); min-height: 44px; overflow-wrap: break-word; }
  .case[open] > summary { border-bottom: 1px solid var(--line); }
  .case > summary:focus-visible, .disclosure > summary:focus-visible, .basis > summary:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; border-radius: 2px; }
  .leads { list-style: none; padding: var(--s3); margin: 0; display: grid; gap: var(--s4); }
  .lead { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1.2fr) auto minmax(0, 1fr); gap: var(--s2); align-items: start; padding-bottom: var(--s4); border-bottom: 1px dashed var(--line); }
  .lead:last-child { border-bottom: 0; padding-bottom: 0; }
  .step { display: grid; gap: var(--s2); align-content: start; min-width: 0; padding: var(--s1) 0 0; border: 0; border-top: 1px solid var(--line); background: transparent; }
  .step.thai { padding: var(--s3); border: 0; border-radius: var(--r-control); background: var(--surface-2); }
  .step h3 { margin: 0; font-size: var(--t-md); line-height: 1.45; font-weight: 700; color: var(--head); }
  .lead-ref { margin: 0; display: grid; gap: 2px; font-size: var(--t-md); line-height: 1.45; color: var(--ink); min-width: 0; }
  .field-label { color: var(--muted); font-weight: 600; }
  .lead-ref .strong { font-weight: 700; color: var(--head); overflow-wrap: anywhere; }
  .arrow { align-self: center; color: var(--muted); font-weight: 700; }
  .lead-foot { grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--s3); align-items: flex-start; font-size: var(--t-md); line-height: 1.5; }
  .lead-foot p { margin: 0; }
  .cons { min-width: 0; flex: 1 1 320px; overflow-wrap: break-word; }
  .consl { display: grid; gap: 2px; margin-top: 4px; font-size: var(--t-md); line-height: 1.5; color: var(--ink-2); }
  .kv { display: grid; grid-template-columns: minmax(96px, 38%) minmax(0, 1fr); gap: 4px var(--s3); font-size: var(--t-md); line-height: 1.5; }
  .kv dt { color: var(--muted); font-size: var(--t-md); line-height: 1.45; font-weight: 600; padding-top: 0; margin: 0; }
  .kv dd { overflow-wrap: anywhere; min-width: 0; margin: 0; }
  .kv .strong { font-weight: 700; color: var(--head); }
  .scope { display: grid; gap: var(--s2); padding: 0 var(--s3) var(--s3); }
  .scope h3 { margin: 0; font-size: var(--t-md); line-height: 1.45; color: var(--head); }
  .scope td, .scope th { vertical-align: top; }
  .rows th, .rows td, .scope table th, .scope table td, .basis table th, .basis table td:not(.hash) { font-size: var(--t-md); }
  .rows .small, .scope .small { font-size: var(--t-md); }
  @media (min-width: 641px) { .rows { min-width: 1250px; } }
  @media (max-width: 1500px) { .kv { grid-template-columns: minmax(0, 1fr); } }

  @media (max-width: 1100px) {
    .lead { grid-template-columns: minmax(0, 1fr); }
    .arrow { display: none; }
  }
  @media (max-width: 760px) { .fb { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 640px) {
    .scope table { min-width: 700px; }
    .rows thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr, .rows td { display: block; width: 100%; }
    .rows tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
    .rows td { border: 0; padding: 4px var(--s4); }
    .rows td::before { content: attr(data-label); display: block; font-size: var(--t-md); line-height: 1.45; font-weight: 700; color: var(--muted); }
    .kv { grid-template-columns: minmax(0, 1fr); }
  }
</style>
