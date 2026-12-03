import { parseDay } from "../dates.ts";
import { bindingState, type Binding, type SpecField, type SpecHeader } from "./spec.ts";

type Bilingual = Readonly<{ en: string; th: string }>;

interface Check {
  readonly id: string;
  readonly owner: string;
  readonly affectedOutput: string;
  readonly question: Bilingual;
  readonly evidenceRequest: Bilingual;
  readonly lookupIds: readonly string[];
}

export interface FilingTask extends Check {
  readonly status: "OPEN";
  readonly reviewState: "HUMAN_PENDING";
  readonly ruleState: "UNVERIFIED" | null;
  readonly dueDate: string | null;
}

interface FilingLookup {
  readonly id: string;
  readonly url: string;
  readonly repositoryCitation: string;
}

export interface FilingChecklist {
  readonly jurisdiction: "TH";
  readonly status: "OPEN";
  readonly header: SpecHeader;
  readonly tasks: readonly FilingTask[];
  readonly lookups: readonly FilingLookup[];
}

export type FilingChecklistView =
  | { readonly state: "current"; readonly checklist: FilingChecklist }
  | { readonly state: "STALE" | "OUT_OF_SCOPE"; readonly checklist: null };

const CHECKS: readonly Check[] = [
  {
    id: "filing-path", owner: "RA", affectedOutput: "filing-path",
    question: {
      en: "Which Thai generic registration pathway applies to this presentation?",
      th: "ผลิตภัณฑ์ตามสเปกนี้ต้องตรวจสอบช่องทางการขึ้นทะเบียนยาสามัญของไทยช่องทางใด",
    },
    evidenceRequest: {
      en: "Thai FDA pathway document for this presentation and a dated RA applicability note. Include the NDI record if a product registration is cited.",
      th: "ขอเอกสาร อย. ที่ระบุช่องทางสำหรับผลิตภัณฑ์ตามสเปกนี้ พร้อมบันทึกลงวันที่ของฝ่ายทะเบียนยา หากอ้างทะเบียนตำรับ ให้แนบรายการจาก NDI",
    },
    lookupIds: ["thai-ndi"],
  },
  {
    id: "governing-edition", owner: "RA", affectedOutput: "filing-path",
    question: {
      en: "Which edition and clauses govern this Thai filing at the spec cutoff?",
      th: "ณ วันตัดข้อมูลของสเปก ต้องใช้ข้อกำหนดการยื่นทะเบียนฉบับใดและข้อใด",
    },
    evidenceRequest: {
      en: "Thai FDA title, edition, effective date, exact clauses, and any amendment or transition provisions. If regional guidance is cited, include dated Thai adoption evidence for this form and route.",
      th: "ขอชื่อเอกสาร อย. ฉบับ วันที่มีผล ข้อที่เกี่ยวข้อง และประกาศแก้ไขหรือบทเฉพาะกาล หากอ้างแนวทางอาเซียน ให้แนบหลักฐานลงวันที่ว่าไทยรับแนวทางนั้นมาใช้กับรูปแบบยาและวิถีให้ยานี้",
    },
    lookupIds: ["asean-be"],
  },
  {
    id: "comparator", owner: "RA", affectedOutput: "be-plan",
    question: {
      en: "Which reference product and source market are proposed, and what supports suitability for this presentation?",
      th: "จะใช้ผลิตภัณฑ์อ้างอิงใดจากตลาดใด และมีหลักฐานอะไรว่าเหมาะกับผลิตภัณฑ์ตามสเปกนี้",
    },
    evidenceRequest: {
      en: "Reference brand and manufacturer, active ingredient and basis, strength, dosage form and release type, route, source market, product or registry record, and Thai FDA source for comparator suitability.",
      th: "ขอชื่อการค้า ผู้ผลิต ตัวยาสำคัญและฐานการระบุความแรง ความแรง รูปแบบยาและลักษณะการปลดปล่อย วิถีให้ยา ตลาดที่จัดหา เอกสารผลิตภัณฑ์หรือรายการทะเบียน และหลักฐานจาก อย. ที่ใช้ประเมินความเหมาะสมของผลิตภัณฑ์อ้างอิง",
    },
    lookupIds: ["thai-ndi"],
  },
  {
    id: "be-basis", owner: "RA", affectedOutput: "be-plan",
    question: {
      en: "What is the proposed basis for a bioequivalence (BE) study or a waiver for this presentation?",
      th: "จะเสนอให้ศึกษาชีวสมมูล (BE) หรือขอยกเว้นการศึกษา โดยอ้างหลักฐานอะไรสำหรับผลิตภัณฑ์ตามสเปกนี้",
    },
    evidenceRequest: {
      en: "Presentation-specific rationale, applicable Thai FDA clause and edition, and supporting data for a study or waiver. Include dated Thai adoption evidence if invoking regional guidance.",
      th: "ขอเหตุผลที่ใช้กับผลิตภัณฑ์ตามสเปกนี้ ข้อและฉบับของเอกสาร อย. พร้อมข้อมูลประกอบการศึกษาหรือการขอยกเว้น หากอ้างแนวทางอาเซียน ให้แนบหลักฐานลงวันที่ว่าไทยรับแนวทางนั้นมาใช้",
    },
    lookupIds: ["asean-be"],
  },
  {
    id: "be-study-plan", owner: "BE", affectedOutput: "be-plan",
    question: {
      en: "If a study is proposed, what design, reference lot and test batch would be used?",
      th: "หากเสนอให้ศึกษาชีวสมมูล จะใช้รูปแบบการศึกษา รุ่นผลิตของยาอ้างอิง และรุ่นผลิตของยาทดสอบใด",
    },
    evidenceRequest: {
      en: "Draft protocol linked to the proposed comparator, reference lot record and test batch identity, scale and link to the proposed formulation and process.",
      th: "ขอร่างโครงร่างการศึกษาที่ระบุยาอ้างอิงที่เสนอ หลักฐานรุ่นผลิตของยาอ้างอิง และข้อมูลรุ่นผลิตกับขนาดการผลิตของยาทดสอบที่เชื่อมกับสูตรและกระบวนการผลิตที่เสนอ",
    },
    lookupIds: [],
  },
  {
    id: "be-schedule", owner: "BE", affectedOutput: "technical-timeline",
    question: {
      en: "What dates and dependencies support the proposed BE timeline?",
      th: "มีหลักฐานอะไรยืนยันวันที่และเงื่อนไขที่ต้องทำให้เสร็จก่อนในแผนงาน BE ที่เสนอ",
    },
    evidenceRequest: {
      en: "Dated plan for reference sourcing, test batch release, study and reporting, or a dated RA note explaining why a study schedule does not apply.",
      th: "ขอแผนลงวันที่สำหรับการจัดหายาอ้างอิง การปล่อยผ่านรุ่นผลิตของยาทดสอบ การศึกษา และการออกรายงาน หรือบันทึกลงวันที่จากฝ่ายทะเบียนยาที่อธิบายเหตุผลหากไม่ต้องจัดทำกำหนดการศึกษา",
    },
    lookupIds: [],
  },
  {
    id: "formulation-process", owner: "R&D", affectedOutput: "submission-dossier",
    question: {
      en: "Which formulation and manufacturing process will the team assess for this spec edition?",
      th: "สำหรับสเปกฉบับนี้ ทีมจะประเมินสูตรตำรับและกระบวนการผลิตใด",
    },
    evidenceRequest: {
      en: "Controlled formulation and process documents covering active ingredient and strength basis, release characteristics, manufacturing site and batch scale.",
      th: "ขอเอกสารควบคุมสูตรและกระบวนการผลิตที่ระบุตัวยาสำคัญและฐานการระบุความแรง ลักษณะการปลดปล่อย สถานที่ผลิต และขนาดรุ่นผลิต",
    },
    lookupIds: [],
  },
  {
    id: "pack-unit", owner: "RD/RA", affectedOutput: "unit-crosswalk",
    question: {
      en: "Which product and pack codes and count per pack match this exact presentation?",
      th: "รหัสผลิตภัณฑ์ รหัสบรรจุภัณฑ์ และจำนวนหน่วยต่อบรรจุภัณฑ์ใดตรงกับผลิตภัณฑ์ตามสเปกนี้",
    },
    evidenceRequest: {
      en: "Controlled pack specification and dated code-list entries (including TMT identifier and level where applicable), with raw code, original unit, exact presentation match, pack size and conversion factor.",
      th: "ขอเอกสารควบคุมบรรจุภัณฑ์และรายการรหัสที่ระบุฉบับหรือวันที่มีผล รวมถึงรหัสและระดับ TMT หากเกี่ยวข้อง ระบุรหัสและหน่วยเดิม ผลการตรวจความตรงกับสเปก จำนวนหน่วยต่อบรรจุภัณฑ์ และตัวคูณแปลงหน่วย",
    },
    lookupIds: [],
  },
  {
    id: "labelling", owner: "RA", affectedOutput: "labels",
    question: {
      en: "Which draft labels and product information will be reviewed, and which Thai text governs them?",
      th: "จะตรวจร่างฉลากและเอกสารข้อมูลยาฉบับใด และอ้างข้อกำหนดไทยฉบับใด",
    },
    evidenceRequest: {
      en: "Draft labels by pack, proposed product information, and the applicable Thai FDA edition and clauses with an RA mapping to this presentation.",
      th: "ขอร่างฉลากแยกตามขนาดบรรจุ ร่างเอกสารข้อมูลยา เอกสาร อย. ฉบับและข้อที่เกี่ยวข้อง และบันทึกฝ่ายทะเบียนยาว่าแต่ละข้อใช้กับผลิตภัณฑ์ตามสเปกนี้อย่างไร",
    },
    lookupIds: [],
  },
  {
    id: "establishment", owner: "QA", affectedOutput: "submission-dossier",
    question: {
      en: "Which establishment will manufacture or import the proposed presentation, and what evidence covers its scope?",
      th: "สถานประกอบการใดจะผลิตหรือนำเข้าผลิตภัณฑ์ตามสเปกนี้ และมีหลักฐานอะไรยืนยันขอบเขตที่ได้รับอนุญาต",
    },
    evidenceRequest: {
      en: "Dated evidence of the specific site and activity, licence scope and supporting QA documents. Catalogue entries may help locate the site.",
      th: "ขอหลักฐานลงวันที่ที่ระบุสถานที่ กิจกรรม และขอบเขตใบอนุญาต พร้อมเอกสารประกอบจากฝ่ายประกันคุณภาพ โดยใช้แค็ตตาล็อกเป็นจุดเริ่มต้นในการค้นหาสถานที่",
    },
    lookupIds: ["thai-manufacturers", "thai-importers"],
  },
];

// These are lookup leads. They supply no rule, edition, or product-level finding.
const LOOKUPS: readonly FilingLookup[] = [
  { id: "thai-ndi",
    url: "https://ndi.fda.moph.go.th/drug_info",
    repositoryCitation: "docs/research/THAI-OPEN-DATA-G3.md#source-survey" },
  { id: "asean-be",
    url: "https://asean.org/wp-content/uploads/2021/01/ASEAN-Guideline-for-the-Conduct-of-Bioavailability-and-Bioequivalence-Studies.pdf",
    repositoryCitation: "docs/receipts/MW-G3B-BE.md" },
  { id: "thai-manufacturers",
    url: "https://data.go.th/en/dataset/drug-manufacturing-licensee",
    repositoryCitation: "data-pack/thai/recipes/sources.json#/7" },
  { id: "thai-importers",
    url: "https://data.go.th/en/dataset/drug-import-licensee",
    repositoryCitation: "data-pack/thai/recipes/sources.json#/8" },
];

const SPEC_FIELDS: Readonly<Record<SpecField, readonly [string, string, string]>> = {
  "presentation.ingredient": ["active ingredient and strength basis", "ตัวยาสำคัญและฐานการระบุความแรง", "R&D"],
  "presentation.strength": ["strength per unit", "ความแรงต่อหน่วย", "R&D"],
  "presentation.dosageForm": ["dosage form and release type", "รูปแบบยาและลักษณะการปลดปล่อย", "R&D"],
  "presentation.route": ["route of administration", "วิถีให้ยา", "R&D"],
  "jurisdiction": ["filing jurisdiction", "ประเทศที่จะยื่นทะเบียน", "RA"],
  "channel": ["target channel", "ช่องทางจำหน่ายเป้าหมาย", "RD/RA"],
  "cutoff": ["evidence cutoff", "วันตัดข้อมูลหลักฐาน", "RD/RA"],
};

/** Build an internal review checklist for the verified current header and requested case pins. */
export function buildFilingChecklist(
  requested: Binding | null,
  current: SpecHeader | null,
  dueDates: Readonly<Record<string, string>> = {},
): FilingChecklistView {
  if (!current || bindingState(requested, current) === "STALE") {
    return { state: "STALE", checklist: null };
  }
  if (current.jurisdiction !== "TH" && current.jurisdiction !== null) {
    return { state: "OUT_OF_SCOPE", checklist: null };
  }

  function openTask(check: Check, ruleState: FilingTask["ruleState"]): FilingTask {
    const dueDate = dueDates[check.id];
    return {
      ...check,
      status: "OPEN",
      reviewState: "HUMAN_PENDING",
      ruleState,
      dueDate: typeof dueDate === "string" && dueDate.length === 10 && parseDay(dueDate) ? dueDate : null,
    };
  }

  const specTasks = current.missingOwners.map(({ field, owner }) => {
    const [en, th, defaultOwner] = SPEC_FIELDS[field];
    return openTask({
      id: `spec:${field}`,
      owner: owner ?? defaultOwner,
      affectedOutput: "shared-spec",
      question: { en: `What is the ${en} for this case?`, th: `${th}ของกรณีนี้คืออะไร` },
      evidenceRequest: {
        en: `Dated spec record or approved case note that confirms the ${en}.`,
        th: `ขอสเปกหรือบันทึกของกรณีที่ลงวันที่และยืนยัน${th}`,
      },
      lookupIds: [],
    }, null);
  });
  const tasks = CHECKS.map((check) => openTask(check, "UNVERIFIED"));

  return {
    state: "current",
    checklist: { jurisdiction: "TH", status: "OPEN", header: current, tasks: [...specTasks, ...tasks], lookups: LOOKUPS },
  };
}
