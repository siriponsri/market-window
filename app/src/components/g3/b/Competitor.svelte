<script lang="ts">
  import SourceCell from "../SourceCell.svelte";
  import { sourceName } from "../../../lib/sourceNames.ts";
  import PageHeader from "../../PageHeader.svelte";
  import { drugName, tr } from "../../../lib/state.svelte.ts";
  import type { OpenTask, ProjectedRow } from "../../../lib/g3/index.ts";
  import type { ViewProps } from "../a/ModuleHost.svelte";
  import { formatDay } from "../../../lib/dates.ts";
  import SourceDrawer, { type DrawerEntry, type RichSource } from "./SourceDrawer.svelte";
  import { coverageLabel } from "./CoverageChips.svelte";

  let { model, lang, drugId }: ViewProps = $props();

  const S = {
    en: {
      title: "Competitor",
      lede: "Who holds, makes, sponsors and was recorded against each presentation, kept by role. A company can appear in several roles, and each role is counted on its own. Names stay as the source wrote them.",
      howToRead: "How to read this view",
      summaryTitle: "Coverage and active source",
      dataStatus: "Data status",
      summaryDate: "Date",
      coversHead: "What it covers",
      summaryCovers: "Covers {pres} presentations and {roles} role records in this view.",
      answerTitle: "Roles recorded for this drug",
      answerMeta: "Counted by role, never merged",
      answerSentence: "Presentations, applicants, holders and manufacturers are counted from separate rows. A trial sponsor is a pipeline lead, not a holder.",
      cPres: "Presentations",
      cHolder: "Holders",
      cMan: "Manufacturers",
      cLead: "Pipeline leads",
      cPresSub: "Each registered product and strength counts once",
      cApplicantSub: "Applicants, distinct by name and scope",
      cHolderSub: "Registration holders, distinct by name and scope",
      cManSub: "Manufacturers, distinct by name and scope",
      cLeadSub: "Trial sponsors with a trial ID",
      otherRoles: "Also recorded, counted separately",
      cApplicant: "Applicants",
      cAssignee: "Recorded assignees",
      countsFromRows: "This reader sent no counts. Each figure is the number of rows listed below, not a separate statistic.",
      fixtureChip: "Fixture data (synthetic), not live coverage",
      scopedChip: "Captured sample, full coverage not measured",
      back: "Back to the dossier",
      presTitle: "Presentations",
      presMeta: "One row per registered product and strength",
      colProduct: "Product and strength",
      colMarket: "Listing status",
      colFormRoute: "Form and route",
      colAuthority: "Authority",
      colReg: "Registration or approval date",
      colLaunch: "Commercial launch",
      colSource: "Source",
      noLaunch: "No documented launch",
      noLaunchNote: "No source records a launch date for the rows marked so. A registration or an approval is not a launch.",
      before1982: "Before 1982",
      noDate: "Not recorded",
      rx: "Prescription",
      otc: "Over the counter",
      discontinued: "Discontinued",
      noStatus: "Not reported",
      notWithdrawn: "FDA determined that it was not withdrawn for safety or effectiveness reasons",
      usScope: "US rows come from the FDA Orange Book and match the ingredient text exactly. Combinations, other salts and most biological products are left out, so a missing generic here does not prove that none exists.",
      usStatus: "Discontinued means FDA lists the product outside its active section. FDA gives no exact day for approvals before 1982.",
      linked: "{n} presentations",
      showAll: "Show all {n} presentations",
      showFewer: "Show fewer presentations",
      form: "Form",
      route: "Route",
      rolesTitle: "Companies by role",
      rolesMeta: "Original names, one row per company and role",
      colRole: "Role",
      colName: "Original name",
      colCountry: "Country",
      colPres: "Linked presentations",
      colTrial: "Trial ID",
      noTrial: "Not a trial role",
      noLink: "No presentation linked",
      roleHolder: "Holder",
      roleMan: "Manufacturer",
      roleApplicant: "Applicant",
      roleAssignee: "Recorded assignee",
      roleSponsor: "Trial sponsor",
      roleOther: "Other role",
      glossTitle: "What each role means",
      glossHolder: "Holder: the party named as holding the registration.",
      glossMan: "Manufacturer: the party named as making the product.",
      glossApplicant: "Applicant: the party that applied. For US products it is the applicant that FDA lists now. It may differ from the holder.",
      glossSponsor: "Trial sponsor: the party named as sponsoring a registered trial. It is a pipeline lead, not a market holder.",
      glossAssignee: "Recorded assignee: the party named in a recorded assignment. It is not a statement of present ownership.",
      aliasTitle: "Name matches awaiting review",
      aliasMeta: "Proposed, not applied",
      aliasLead: "A proposed alias joins two spellings of one company. Until a reviewer confirms it, both names stay separate and no count changes.",
      colAsWritten: "As recorded",
      colProposed: "Proposed name",
      colStatus: "Status",
      needsConfirm: "Needs confirmation",
      reviewer: "Reviewer task",
      reviewerOwner: "Owner: reviewer",
      noActionYet: "Alias confirmation is deferred in this build. The proposal stays unapplied and both names stay separate.",
      noAlias: "No name match is waiting for review.",
      emptyPres: "No presentation is recorded for this scope.",
      emptyRoles: "No company role is recorded for this scope.",
      basisTitle: "Edition and sources",
      edition: "Edition",
      asOf: "as of",
      sourceHead: "Source",
      locatorHead: "Locator",
      coverageHead: "Coverage state",
      coverageNone: "Not reported",
      noSources: "No source is listed for this view.",
      sourceFor: "Source for {what}",
      noRowSource: "No source",
      empty: "No competitor rows for this drug, territory and evidence date. Nothing is estimated.",
      statusUnavailable: "This view is unavailable for this edition. Nothing is shown.",
      statusIncompatible: "The installed edition is not compatible with the base pack, so the view stays closed.",
      statusPartial: "Only part of the competitor evidence is available for this edition.",
      noReader: "The Competitor reader is not installed in this build. Nothing is shown, so nothing here can be mistaken for a result.",
      failed: "Competitor could not be read.",
      loading: "Loading Competitor",
    },
    th: {
      title: "คู่แข่ง",
      lede: "ใครเป็นผู้ถือทะเบียน ผู้ผลิต ผู้สนับสนุนการทดลอง และผู้ถูกบันทึกไว้กับแต่ละรูปแบบผลิตภัณฑ์ แยกตามบทบาท บริษัทหนึ่งอาจมีหลายบทบาท และนับแต่ละบทบาทแยกกัน ชื่อคงตามที่แหล่งข้อมูลเขียนไว้",
      howToRead: "วิธีอ่านหน้านี้",
      summaryTitle: "ความครอบคลุมและแหล่งข้อมูลที่ใช้",
      dataStatus: "สถานะข้อมูล",
      summaryDate: "วันที่",
      coversHead: "สิ่งที่แหล่งข้อมูลบันทึก",
      summaryCovers: "ครอบคลุมรูปแบบผลิตภัณฑ์ {pres} รายการ และบันทึกบทบาท {roles} รายการในมุมมองนี้",
      answerTitle: "บทบาทที่บันทึกไว้สำหรับยานี้",
      answerMeta: "นับตามบทบาท ไม่รวมกัน",
      answerSentence: "รูปแบบผลิตภัณฑ์ ผู้ยื่นคำขอ ผู้ถือทะเบียน และผู้ผลิต นับจากแถวที่แยกกัน ผู้สนับสนุนการทดลองคือผู้นำในไปป์ไลน์ ไม่ใช่ผู้ถือทะเบียน",
      cPres: "รูปแบบผลิตภัณฑ์",
      cHolder: "ผู้ถือทะเบียน",
      cMan: "ผู้ผลิต",
      cLead: "ผู้นำในไปป์ไลน์",
      cPresSub: "ผลิตภัณฑ์แต่ละทะเบียนและแต่ละความแรงนับหนึ่งครั้ง",
      cApplicantSub: "ผู้ยื่นคำขอ แยกตามชื่อและขอบเขต",
      cHolderSub: "ผู้ถือทะเบียน แยกตามชื่อและขอบเขต",
      cManSub: "ผู้ผลิต แยกตามชื่อและขอบเขต",
      cLeadSub: "ผู้สนับสนุนการทดลองที่มีรหัสการทดลอง",
      otherRoles: "ที่บันทึกไว้เช่นกัน นับแยกต่างหาก",
      cApplicant: "ผู้ยื่นคำขอ",
      cAssignee: "ผู้รับโอนที่บันทึกไว้",
      countsFromRows: "ตัวอ่านข้อมูลนี้ไม่ได้ส่งจำนวนมา แต่ละตัวเลขคือจำนวนแถวที่แสดงด้านล่าง ไม่ใช่สถิติแยกต่างหาก",
      fixtureChip: "ข้อมูลตัวอย่างสมมติ ไม่ใช่ความครอบคลุมจริง",
      scopedChip: "ตัวอย่างที่เก็บมา ยังไม่ได้วัดความครอบคลุมทั้งหมด",
      back: "กลับไปแฟ้มข้อมูลยา",
      presTitle: "รูปแบบผลิตภัณฑ์",
      presMeta: "หนึ่งแถวต่อหนึ่งทะเบียนและหนึ่งความแรง",
      colProduct: "ผลิตภัณฑ์และความแรง",
      colMarket: "สถานะในรายการ",
      colFormRoute: "รูปแบบยาและทางให้ยา",
      colAuthority: "หน่วยงาน",
      colReg: "วันที่ขึ้นทะเบียนหรืออนุมัติ",
      colLaunch: "การวางจำหน่ายเชิงพาณิชย์",
      colSource: "แหล่งที่มา",
      noLaunch: "ไม่มีเอกสารยืนยันการวางจำหน่าย",
      noLaunchNote: "แถวที่ระบุเช่นนี้ไม่มีแหล่งข้อมูลใดบันทึกวันวางจำหน่าย การขึ้นทะเบียนหรือการอนุมัติไม่ใช่การวางจำหน่าย",
      before1982: "ก่อนปี 2525",
      noDate: "ไม่ได้บันทึก",
      rx: "ยาตามใบสั่งแพทย์",
      otc: "ยาที่ซื้อได้เอง",
      discontinued: "เลิกจำหน่าย",
      noStatus: "ไม่ได้รายงาน",
      notWithdrawn: "FDA พิจารณาแล้วว่าไม่ได้ถอนเพราะเหตุด้านความปลอดภัยหรือประสิทธิผล",
      usScope: "แถวของสหรัฐฯ มาจาก FDA Orange Book โดยจับคู่ชื่อตัวยาที่ตรงกันทุกตัวอักษร จึงไม่รวมยาสูตรผสม เกลือชนิดอื่น และยาชีววัตถุส่วนใหญ่ การไม่พบยาสามัญในหน้านี้จึงไม่ได้พิสูจน์ว่าไม่มี",
      usStatus: "เลิกจำหน่าย หมายถึง FDA จัดผลิตภัณฑ์ไว้นอกรายการที่ยังใช้งาน และ FDA ไม่ได้ระบุวันที่แน่นอนสำหรับการอนุมัติก่อนปี 2525 (ค.ศ. 1982)",
      linked: "{n} รูปแบบผลิตภัณฑ์",
      showAll: "แสดงรูปแบบผลิตภัณฑ์ทั้งหมด {n} รายการ",
      showFewer: "แสดงรูปแบบผลิตภัณฑ์น้อยลง",
      form: "รูปแบบยา",
      route: "ทางให้ยา",
      rolesTitle: "บริษัทตามบทบาท",
      rolesMeta: "ชื่อเดิม หนึ่งแถวต่อบริษัทและบทบาท",
      colRole: "บทบาท",
      colName: "ชื่อเดิม",
      colCountry: "ประเทศ",
      colPres: "รูปแบบผลิตภัณฑ์ที่เชื่อมโยง",
      colTrial: "รหัสการทดลอง",
      noTrial: "ไม่ใช่บทบาทด้านการทดลอง",
      noLink: "ไม่มีรูปแบบผลิตภัณฑ์ที่เชื่อมโยง",
      roleHolder: "ผู้ถือทะเบียน",
      roleMan: "ผู้ผลิต",
      roleApplicant: "ผู้ยื่นคำขอ",
      roleAssignee: "ผู้รับโอนที่บันทึกไว้",
      roleSponsor: "ผู้สนับสนุนการทดลอง",
      roleOther: "บทบาทอื่น",
      glossTitle: "ความหมายของแต่ละบทบาท",
      glossHolder: "ผู้ถือทะเบียน: ผู้ที่ระบุว่าถือทะเบียน",
      glossMan: "ผู้ผลิต: ผู้ที่ระบุว่าผลิตผลิตภัณฑ์",
      glossApplicant: "ผู้ยื่นคำขอ: ผู้ที่ยื่นคำขอ สำหรับผลิตภัณฑ์ในสหรัฐฯ คือผู้ยื่นที่ FDA ระบุในปัจจุบัน อาจไม่ใช่ผู้ถือทะเบียน",
      glossSponsor: "ผู้สนับสนุนการทดลอง: ผู้ที่ระบุว่าสนับสนุนการทดลองที่ลงทะเบียนไว้ เป็นผู้นำในไปป์ไลน์ ไม่ใช่ผู้ถือทะเบียนในตลาด",
      glossAssignee: "ผู้รับโอนที่บันทึกไว้: ผู้ที่ระบุในบันทึกการโอน ไม่ใช่ข้อความยืนยันความเป็นเจ้าของในปัจจุบัน",
      aliasTitle: "ชื่อที่รอการตรวจสอบ",
      aliasMeta: "เสนอไว้ ยังไม่ใช้",
      aliasLead: "ชื่อเรียกอื่นที่เสนอคือการเชื่อมการสะกดสองแบบของบริษัทเดียวกัน จนกว่าผู้ตรวจสอบจะยืนยัน ชื่อทั้งสองยังแยกจากกัน และไม่มีตัวนับใดเปลี่ยน",
      colAsWritten: "ตามที่บันทึก",
      colProposed: "ชื่อที่เสนอ",
      colStatus: "สถานะ",
      needsConfirm: "ต้องยืนยัน",
      reviewer: "งานของผู้ตรวจสอบ",
      reviewerOwner: "ผู้รับผิดชอบ: ผู้ตรวจสอบ",
      noActionYet: "การยืนยันชื่อเรียกอื่นถูกเลื่อนไปในรุ่นนี้ ข้อเสนอจึงยังไม่ถูกนำไปใช้ และทั้งสองชื่อยังแยกกัน",
      noAlias: "ไม่มีชื่อที่รอการตรวจสอบ",
      emptyPres: "ไม่มีรูปแบบผลิตภัณฑ์ที่บันทึกไว้สำหรับขอบเขตนี้",
      emptyRoles: "ไม่มีบทบาทของบริษัทที่บันทึกไว้สำหรับขอบเขตนี้",
      basisTitle: "รุ่นข้อมูลและแหล่งที่มา",
      edition: "รุ่น",
      asOf: "ณ วันที่",
      sourceHead: "แหล่งที่มา",
      locatorHead: "ตำแหน่งอ้างอิง",
      coverageHead: "สถานะความครอบคลุม",
      coverageNone: "ไม่ได้รายงาน",
      noSources: "ไม่มีแหล่งที่มาที่ระบุสำหรับมุมมองนี้",
      sourceFor: "แหล่งที่มาของ {what}",
      noRowSource: "ไม่มีแหล่งที่มา",
      empty: "ไม่มีแถวคู่แข่งสำหรับยา พื้นที่ และวันที่หลักฐานนี้ จึงไม่มีการประมาณค่า",
      statusUnavailable: "มุมมองนี้ไม่พร้อมใช้งานสำหรับรุ่นข้อมูลนี้ จึงไม่แสดงข้อมูล",
      statusIncompatible: "รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก มุมมองนี้จึงปิดไว้",
      statusPartial: "หลักฐานคู่แข่งพร้อมใช้งานเพียงบางส่วนสำหรับรุ่นข้อมูลนี้",
      noReader: "รุ่นนี้ยังไม่ได้ติดตั้งตัวอ่านข้อมูลคู่แข่ง จึงไม่แสดงข้อมูล และไม่มีสิ่งใดที่จะถูกเข้าใจผิดว่าเป็นผลลัพธ์",
      failed: "ไม่สามารถอ่านข้อมูลคู่แข่งได้",
      loading: "กำลังโหลดข้อมูลคู่แข่ง",
    },
  };
  const t = $derived(S[lang]);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
  const region = (what: string) => (lang === "th" ? `ตาราง: ${what} เลื่อนไปด้านข้างได้` : `Table: ${what}. Scrolls sideways.`);
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  /** The Singapore register joins several manufacturers with "&&". */
  const names = (v: unknown) => str(v).replaceAll("&&", "; ");
  const day = (v: string) => formatDay(v, lang);
  const thaiText = (v: string) => /[฀-๿]/.test(v);
  const nameLang = (v: string) => (thaiText(v) ? "th" : "en");

  const COUNTRY: Record<string, { en: string; th: string }> = {
    US: { en: "United States", th: "สหรัฐอเมริกา" },
    TH: { en: "Thailand", th: "ไทย" },
    SG: { en: "Singapore", th: "สิงคโปร์" },
  };
  const countryName = (c: string) => COUNTRY[c]?.[lang] ?? c;
  // The registers write these terms in capitals. A term without a Thai entry keeps the source wording.
  const TERM_TH: Record<string, string> = {
    TABLET: "ยาเม็ด", "TABLET, FILM COATED": "ยาเม็ดเคลือบฟิล์ม", "TABLET, EXTENDED RELEASE": "ยาเม็ดออกฤทธิ์นาน",
    "TABLET, DELAYED RELEASE": "ยาเม็ดออกฤทธิ์ช้า", "TABLET, ORALLY DISINTEGRATING": "ยาเม็ดแตกตัวในปาก",
    CAPSULE: "แคปซูล", "CAPSULE, EXTENDED RELEASE": "แคปซูลออกฤทธิ์นาน", "CAPSULE, DELAYED RELEASE": "แคปซูลออกฤทธิ์ช้า",
    SOLUTION: "สารละลาย", "SOLUTION/DROPS": "สารละลายหยด", "FOR SOLUTION": "สำหรับเตรียมสารละลาย", SUSPENSION: "ยาแขวนตะกอน",
    "FOR SUSPENSION": "สำหรับเตรียมยาแขวนตะกอน", INJECTABLE: "ยาฉีด", "INJECTION, SOLUTION": "สารละลายสำหรับฉีด", POWDER: "ยาผง",
    GRANULE: "แกรนูล", CREAM: "ครีม", OINTMENT: "ขี้ผึ้ง", GEL: "เจล", LOTION: "โลชัน", SUPPOSITORY: "ยาเหน็บ",
    ORAL: "ทางปาก", INJECTION: "ฉีด", SUBCUTANEOUS: "ฉีดใต้ผิวหนัง", INTRAVENOUS: "ฉีดเข้าหลอดเลือดดำ",
    INTRAMUSCULAR: "ฉีดเข้ากล้ามเนื้อ", TOPICAL: "ใช้ภายนอก", OPHTHALMIC: "ทางตา", INHALATION: "สูดดม", NASAL: "ทางจมูก",
    TRANSDERMAL: "ผ่านผิวหนัง", VAGINAL: "ทางช่องคลอด", RECTAL: "ทางทวารหนัก", OTIC: "ทางหู",
  };
  const word = (v: string) => (lang === "th" ? TERM_TH[v.toUpperCase()] : undefined) ?? (v === v.toUpperCase() ? v.charAt(0) + v.slice(1).toLowerCase() : v);

  const view = $derived(model.status === "ready" ? model.view : null);
  const sourcesOf = (r: ProjectedRow): RichSource[] => (Array.isArray(r.sourceRefs) ? (r.sourceRefs as RichSource[]) : []);

  interface Pres { id: string; country: string; authority: string; form: string; route: string; strength: string; name: string; application: string; status: string; notWithdrawn: boolean; reg: string; launch: string | null; row: ProjectedRow }
  interface Role { id: string; kind: string; role: string; country: string; name: string; trialId: string; presIds: string[]; rows: ProjectedRow[] }
  interface Alias { id: string; country: string; name: string; candidate: string; status: string; row: ProjectedRow }

  const rows = $derived(view?.rows ?? []);
  const STATUS_LABEL = $derived<Record<string, string>>({ prescription: t.rx, "over-the-counter": t.otc, discontinued: t.discontinued });
  const pres = $derived<Pres[]>(rows.filter((r) => r.kind === "presentation").map((r) => ({
    id: r.id, country: str(r.country), authority: str(r.authority), form: str(r.form), route: str(r.route), strength: str(r.strength),
    name: str(r.originalName), application: str(r.application), status: str(r.marketingStatus), notWithdrawn: r.notWithdrawnForSafety === true,
    reg: str(r.registrationDate), launch: str(r.launchDate) || null, row: r,
  })).sort((a, b) => Number(a.status === "discontinued") - Number(b.status === "discontinued")));
  // A long list opens with a few rows from each country, so no country hides behind another.
  const LONG = 12;
  const PER_COUNTRY = 6;
  let expandedFor = $state<string | null>(null);
  const expanded = $derived(expandedFor !== null && expandedFor === drugId);
  const shownPres = $derived(expanded || pres.length <= LONG ? pres : pres.filter((p) => pres.filter((x) => x.country === p.country).indexOf(p) < PER_COUNTRY));
  const hasOrangeBook = $derived(pres.some((p) => p.application));
  const roles = $derived<Role[]>(rows.filter((r) => r.kind === "company-role" || r.kind === "pipeline-lead").map((r) => ({
    id: r.id, kind: str(r.kind), role: str(r.role), country: str(r.country), name: names(r.originalName), trialId: str(r.trialId),
    presIds: Array.isArray(r.presentationIds) ? (r.presentationIds as unknown[]).filter((x): x is string => typeof x === "string") : [], rows: [r],
  })));
  const aliases = $derived<Alias[]>(rows.filter((r) => r.kind === "alias-proposal").map((r) => ({
    id: r.id, country: str(r.country), name: str(r.originalName), candidate: str(r.candidateName), status: str(r.status), row: r,
  })));

  const ROLE_ORDER = ["holder", "manufacturer", "applicant", "recorded-assignee", "sponsor"];
  const roleName = (r: Role) => (r.kind === "pipeline-lead" || r.role === "sponsor" ? t.roleSponsor : ({ holder: t.roleHolder, manufacturer: t.roleMan, applicant: t.roleApplicant, "recorded-assignee": t.roleAssignee } as Record<string, string>)[r.role] ?? t.roleOther);
  const roleKey = (r: Role) => (r.kind === "pipeline-lead" ? "sponsor" : r.role);
  // A register repeats a company once per product. The page shows it once per role, as the counts do.
  const grouped = $derived.by(() => {
    const seen = new Map<string, Role>();
    for (const r of roles) {
      const key = JSON.stringify([r.kind, r.role, r.country, r.name, r.trialId]);
      const same = seen.get(key);
      seen.set(key, same ? { ...same, presIds: [...new Set([...same.presIds, ...r.presIds])], rows: [...same.rows, ...r.rows] } : r);
    }
    return [...seen.values()];
  });
  const sortedRoles = $derived([...grouped].sort((a, b) => ROLE_ORDER.indexOf(roleKey(a)) - ROLE_ORDER.indexOf(roleKey(b))));

  // The reader computes the counts (view.counts). Only a reader that sends none gets the listed-row figure, and then the page says so.
  const supplied = $derived((view as unknown as { counts?: Record<string, number> } | null)?.counts ?? null);
  const listed = (key: string) => grouped.filter((r) => roleKey(r) === key && (key === "sponsor" ? r.kind === "pipeline-lead" : r.kind === "company-role")).length;
  const count = (key: string) => supplied?.[key] ?? (key === "presentations" ? pres.length : listed(key));

  const activeSources = $derived(view?.sources ?? []);
  const sourceNames = $derived([...new Set(activeSources.map((s) => `${sourceName(s)} (${s.edition})`))].join(", "));
  const coverageNotes = $derived([...new Set(activeSources.map((s) => coverageLabel(lang, s as RichSource)).filter((x): x is string => Boolean(x)))].join(", "));

  const presLabel = (id: string) => {
    const p = pres.find((x) => x.id === id);
    return p ? [p.name, p.strength, word(p.form)].filter(Boolean).join(" ") : id;
  };
  const taskFor = (rowId: string): OpenTask | undefined => view?.openTasks.find((x) => x.rowId === rowId);

  let drawer = $state<{ heading: string; entries: DrawerEntry[]; trigger: HTMLElement | null } | null>(null);
  function openSource(event: Event, heading: string, ...from: ProjectedRow[]) {
    drawer = { heading, entries: [{ label: heading, sources: from.flatMap(sourcesOf) }], trigger: event.currentTarget as HTMLElement };
  }
  const synthetic = $derived((view?.sources ?? []).some((s) => s.synthetic) || rows.some((r) => sourcesOf(r).some((s) => s.synthetic)));

  $effect(() => {
    document.title = `${t.title} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });
</script>

{#snippet linked(r: Role)}
  <ul class="plainlist">{#each r.presIds as id (id)}<li class="ident">{presLabel(id)}</li>{/each}</ul>
{/snippet}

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
  <div class="state" role="alert" data-testid="competitor-unavailable">
    <p>{model.reason === "no-reader" ? t.noReader : `${t.failed} ${model.message}`}</p>
  </div>
{:else}
  {#if view}
    <section class="status-block" aria-labelledby="cp-status-h">
      <div class="status-head"><h2 id="cp-status-h">{t.summaryTitle}</h2></div>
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
          <div><dt>{t.coversHead}</dt><dd>{fill(t.summaryCovers, { pres: pres.length, roles: grouped.length })}</dd></div>
        </dl>
      {/if}
    </section>

    {#if view.status === "available" || view.status === "partial"}
      <details class="more howto">
        <summary>{t.howToRead}</summary>
        <div class="howto-body">
          <p>{t.lede}</p>
          <p>{t.answerSentence}</p>
        </div>
      </details>

      {#if rows.length === 0}
        <p class="empty panel mt" data-testid="competitor-empty">{t.empty}</p>
      {:else}
        <section class="panel answer" aria-labelledby="cp-ans-h">
          <div class="panel-head"><h2 id="cp-ans-h">{t.answerTitle}</h2><span class="panel-meta">{t.answerMeta}</span></div>
          <div class="panel-body">
            <dl class="facts mt" data-testid="competitor-counts">
              <div class="row"><dt>{t.cPres}<small>{t.cPresSub}</small></dt><dd class="num" data-testid="count-presentations">{count("presentations")}</dd><dd class="who"></dd></div>
              <div class="row"><dt>{t.cApplicant}<small>{t.cApplicantSub}</small></dt><dd class="num" data-testid="count-applicant">{count("applicant")}</dd><dd class="who"></dd></div>
              <div class="row"><dt>{t.cHolder}<small>{t.cHolderSub}</small></dt><dd class="num" data-testid="count-holder">{count("holder")}</dd><dd class="who"></dd></div>
              <div class="row"><dt>{t.cMan}<small>{t.cManSub}</small></dt><dd class="num" data-testid="count-manufacturer">{count("manufacturer")}</dd><dd class="who"></dd></div>
              <div class="row"><dt>{t.cLead}<small>{t.cLeadSub}</small></dt><dd class="num" data-testid="count-lead">{count("sponsor")}</dd><dd class="who"></dd></div>
            </dl>
            <p class="small mt">{t.otherRoles}: {t.cAssignee} <b class="inline-num" data-testid="count-assignee">{count("recorded-assignee")}</b></p>
            {#if !supplied}<p class="small mt" data-testid="counts-from-rows">{t.countsFromRows}</p>{/if}
          </div>
        </section>

        <section class="panel mt5" aria-labelledby="cp-pres-h">
          <div class="panel-head"><h2 id="cp-pres-h">{t.presTitle}</h2><span class="panel-meta">{t.presMeta}</span></div>
          {#if pres.length === 0}
            <p class="empty">{t.emptyPres}</p>
          {:else}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <div class="twrap" tabindex="0" role="region" aria-label={region(t.presTitle)}>
              <table class="rows" data-testid="competitor-presentations">
                <caption class="sr-only">{t.presTitle}</caption>
                <thead><tr><th scope="col">{t.colProduct}</th><th scope="col">{t.colFormRoute}</th><th scope="col">{t.colAuthority}</th>{#if hasOrangeBook}<th scope="col">{t.colMarket}</th>{/if}<th scope="col" class="num">{t.colReg}</th><th scope="col" class="num">{t.colLaunch}</th><th scope="col">{t.colSource}</th></tr></thead>
                <tbody>
                  {#each shownPres as p (p.id)}
                    <tr>
                      <td data-label={t.colProduct}><b class="ident" lang="en">{p.name || p.strength}</b>{#if p.name}<span class="block ident" lang="en">{p.strength}</span>{/if}</td>
                      <td data-label={t.colFormRoute}>{word(p.form)}, {word(p.route)}</td>
                      <td data-label={t.colAuthority}><span><span lang="en">{p.authority}</span> ({countryName(p.country)})</span>{#if p.application}<span class="block ident" lang="en">{p.application}</span>{/if}</td>
                      {#if hasOrangeBook}
                        <td data-label={t.colMarket} data-status={p.status || undefined}>{STATUS_LABEL[p.status] ?? t.noStatus}{#if p.notWithdrawn}<span class="small block">{t.notWithdrawn}</span>{/if}</td>
                      {/if}
                      <td data-label={t.colReg} class="num">{p.reg ? day(p.reg) : p.application ? t.before1982 : t.noDate}</td>
                      <td data-label={t.colLaunch} class:num={p.launch !== null}>
                        {#if p.launch}
                          <b>{day(p.launch)}</b>
                        {:else}
                          <span class="status-text st-none" data-testid="no-launch"><svg class="icon" aria-hidden="true"><use href="#i-close" /></svg>{t.noLaunch}</span>
                        {/if}
                      </td>
                      <td data-label={t.colSource}>
                        {#if sourcesOf(p.row).length}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: presLabel(p.id) })} onclick={(e) => openSource(e, presLabel(p.id), p.row)}>{t.colSource}</button>{:else}<span class="small">{t.noRowSource}</span>{/if}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
            {#if pres.length > LONG}
              <p class="more-rows"><button type="button" class="btn btn-2" data-testid="presentations-toggle" aria-expanded={expanded} onclick={() => (expandedFor = expanded ? null : (drugId ?? null))}>{expanded ? t.showFewer : fill(t.showAll, { n: pres.length })}</button></p>
            {/if}
            <div class="notes" data-testid="presentation-notes">
              {#if pres.some((p) => !p.launch)}<p>{t.noLaunchNote}</p>{/if}
              {#if hasOrangeBook}<p>{t.usStatus}</p><p>{t.usScope}</p>{/if}
            </div>
          {/if}
        </section>

        <section class="panel mt5" aria-labelledby="cp-roles-h">
          <div class="panel-head"><h2 id="cp-roles-h">{t.rolesTitle}</h2><span class="panel-meta">{t.rolesMeta}</span></div>
          {#if roles.length === 0}
            <p class="empty">{t.emptyRoles}</p>
          {:else}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <div class="twrap" tabindex="0" role="region" aria-label={region(t.rolesTitle)}>
              <table class="rows" data-testid="competitor-roles">
                <caption class="sr-only">{t.rolesTitle}</caption>
                <thead><tr><th scope="col">{t.colRole}</th><th scope="col">{t.colName}</th><th scope="col">{t.colCountry}</th><th scope="col">{t.colPres}</th><th scope="col">{t.colTrial}</th><th scope="col">{t.colSource}</th></tr></thead>
                <tbody>
                  {#each sortedRoles as r (r.id)}
                    <tr data-role={roleKey(r)}>
                      <td data-label={t.colRole}><span class="status-text role-text{roleKey(r) === 'sponsor' ? ' sponsor-role' : ''}">{roleName(r)}</span></td>
                      <td data-label={t.colName}><b lang={nameLang(r.name)}>{r.name}</b></td>
                      <td data-label={t.colCountry}>{countryName(r.country)}</td>
                      <td data-label={t.colPres}>
                        {#if r.presIds.length > 4}<details class="linked"><summary>{fill(t.linked, { n: r.presIds.length })}</summary>{@render linked(r)}</details>{:else if r.presIds.length}{@render linked(r)}{:else}<span class="small">{t.noLink}</span>{/if}
                      </td>
                      <td data-label={t.colTrial}>{#if r.trialId}<span class="ident" lang="en">{r.trialId}</span>{:else}<span class="small">{t.noTrial}</span>{/if}</td>
                      <td data-label={t.colSource}>
                        {#if r.rows.some((x) => sourcesOf(x).length)}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: `${roleName(r)} ${r.name}` })} onclick={(e) => openSource(e, `${roleName(r)}: ${r.name}`, ...r.rows)}>{t.colSource}</button>{:else}<span class="small">{t.noRowSource}</span>{/if}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
          <details class="more gloss">
            <summary>{t.glossTitle}</summary>
            <ul class="plainlist">
              <li>{t.glossHolder}</li><li>{t.glossMan}</li><li>{t.glossApplicant}</li><li>{t.glossSponsor}</li><li>{t.glossAssignee}</li>
            </ul>
          </details>
        </section>

        <section class="panel mt5" aria-labelledby="cp-alias-h">
          <div class="panel-head"><h2 id="cp-alias-h">{t.aliasTitle}</h2><span class="panel-meta">{t.aliasMeta}</span></div>
          <div class="panel-body">
            <p class="small">{t.aliasLead}</p>
            {#if aliases.length === 0}
              <p class="mt">{t.noAlias}</p>
            {:else}
              <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
              <div class="twrap" tabindex="0" role="region" aria-label={region(t.aliasTitle)}>
                <table class="rows" data-testid="competitor-aliases">
                  <caption class="sr-only">{t.aliasTitle}</caption>
                  <thead><tr><th scope="col">{t.colAsWritten}</th><th scope="col">{t.colProposed}</th><th scope="col">{t.colStatus}</th><th scope="col">{t.colSource}</th></tr></thead>
                  <tbody>
                    {#each aliases as a (a.id)}
                      {@const task = taskFor(a.id)}
                      <tr>
                        <td data-label={t.colAsWritten}><b lang={nameLang(a.name)}>{a.name}</b><span class="small block">{countryName(a.country)}</span></td>
                        <td data-label={t.colProposed}><span lang={nameLang(a.candidate)}>{a.candidate}</span></td>
                        <td data-label={t.colStatus}>
                          <span class="status-text st-gap" data-testid="alias-status"><svg class="icon" aria-hidden="true"><use href="#i-warn" /></svg>{t.needsConfirm}</span>
                          {#if task}<span class="small block">{t.reviewer}: <span lang="en">{task.label}</span></span>{/if}
                          {#if task?.owner}<span class="small block">{t.reviewerOwner}</span>{/if}
                          <span class="small block">{t.noActionYet}</span>
                        </td>
                        <td data-label={t.colSource}>
                          {#if sourcesOf(a.row).length}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: a.name })} onclick={(e) => openSource(e, a.name, a.row)}>{t.colSource}</button>{:else}<span class="small">{t.noRowSource}</span>{/if}
                        </td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {/if}
          </div>
        </section>
      {/if}

      <details class="more basis mt">
        <summary>{t.basisTitle}</summary>
        <p class="small">{t.edition}: <code>{view.edition.id}</code>, {t.asOf} <code>{view.edition.asOf}</code></p>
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

<SourceDrawer open={drawer !== null} {lang} heading={drawer?.heading ?? ""} entries={drawer?.entries ?? []} trigger={drawer?.trigger ?? null} onclose={() => (drawer = null)} />

<style>
  .scope-line { margin: var(--s2) 0 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s1) var(--s3); font-size: var(--t-md); }
  .ident { overflow-wrap: anywhere; }
  .scope-line a { font-weight: 600; }
  .scope-line a:focus-visible, details > summary:focus-visible, .cite:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .small, .panel-meta, .empty, .state { font-size: var(--t-md); }
  .twrap { overflow-x: auto; }
  .twrap:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .cite { white-space: nowrap; min-height: 32px; font-size: var(--t-md); font-weight: 600; }
  .block { display: block; }
  .mt5 { margin-top: var(--s5); }

  .status-block { margin-top: var(--s4); max-width: 88ch; padding: var(--s3) 0 var(--s4); border-top: 2px solid var(--ink); border-bottom: 1px solid var(--line); }
  .status-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s2) var(--s3); }
  .status-head h2 { margin: 0; font-size: var(--t-lg); color: var(--head); }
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
  @media (max-width: 560px) {
    .src-summary > div { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  }

  .howto { margin-top: var(--s4); max-width: 88ch; }
  .howto > summary, .gloss > summary, .basis > summary { cursor: pointer; min-height: 32px; font-size: var(--t-md); font-weight: 600; color: var(--head); }
  .howto-body { padding-top: var(--s2); max-width: 80ch; }
  .howto-body p { margin: 0 0 var(--s2); font-size: var(--t-md); }

  .answer { margin-top: var(--s5); }
  .facts { margin: var(--s3) 0 0; border-top: 2px solid var(--ink); border-bottom: 2px solid var(--ink); }
  .facts .row { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: var(--s3); align-items: baseline; margin: 0; padding: var(--s2) 0; border-bottom: 1px solid var(--line); }
  .facts .row:last-child { border-bottom: 0; }
  .facts dt { margin: 0; font-weight: 600; }
  .facts dt small { display: block; font-size: var(--t-md); font-weight: 400; color: var(--muted); }
  .facts dd { margin: 0; }
  .facts dd.num { min-width: 3ch; text-align: right; font-size: var(--t-lg); font-weight: 700; font-variant-numeric: tabular-nums; }
  .facts dd.who:empty { display: none; }
  .inline-num { font-variant-numeric: tabular-nums; }

  .status-text { display: inline-flex; align-items: center; gap: 4px; font-size: var(--t-md); font-weight: 600; line-height: 1.45; }
  .status-text .icon { flex: none; width: 16px; height: 16px; }
  .st-gap { color: var(--amber); }
  .st-none { color: var(--ink-2); }
  .role-text { color: var(--ink); }
  .sponsor-role { color: var(--head); font-weight: 700; }
  .plainlist li { padding: 1px 0; overflow-wrap: break-word; }
  .notes { padding: var(--s3) var(--s4); max-width: 88ch; }
  .notes p { margin: 0 0 var(--s2); font-size: var(--t-md); }
  .notes p:last-child { margin-bottom: 0; }
  .more-rows { margin: 0; padding: var(--s3) var(--s4) 0; }
  .linked > summary { cursor: pointer; min-height: 32px; font-weight: 600; color: var(--head); }
  .gloss { padding: 0 var(--s4) var(--s3); }

  table.rows { width: 100%; border-collapse: collapse; font-size: var(--t-md); }
  table.rows thead th { padding: 8px 10px; text-align: left; vertical-align: bottom; font-weight: 700; color: var(--head); border-top: 2px solid var(--ink); border-bottom: 1px solid var(--ink); }
  table.rows tbody td { padding: 10px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--line); }
  table.rows tbody tr:last-child td { border-bottom: 2px solid var(--ink); }
  table.rows thead th.num, table.rows tbody td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .rows td { min-width: 0; overflow-wrap: break-word; }
  .source-id, .locator, .hash { overflow-wrap: anywhere; }
  .hash { font-size: var(--t-xs); }
  .basis code { font-size: var(--t-xs); overflow-wrap: anywhere; }
  .basis table.rows th, .basis table.rows td { font-size: var(--t-md); }
  .basis table.rows th { text-align: center; font-weight: 700; }
  .basis table.rows td.hash { font-size: var(--t-xs); }

  @media (max-width: 640px) {
    .rows thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr { display: block; width: 100%; }
    .rows tbody tr { border-bottom: 1px solid var(--ink); padding: var(--s2) 0; }
    /* The label sits beside its value, so a long list stays readable on a phone. */
    table.rows tbody td, table.rows tbody tr:last-child td { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); column-gap: var(--s3); border: 0; padding: 4px var(--s4); }
    table.rows tbody td.num { text-align: left; white-space: normal; }
    .rows td::before { content: attr(data-label); grid-row: span 3; font-size: var(--t-md); font-weight: 600; color: var(--muted); }
    .rows td > :global(*) { grid-column: 2; justify-self: start; min-width: 0; max-width: 100%; }
    .facts .row { grid-template-columns: minmax(0, 1fr) auto; }
    .facts dd.who { display: none; }
  }
</style>
