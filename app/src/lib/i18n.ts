// UI strings. Every label exists in both languages. Source text (drug names, locators, issuer
// names) is never translated and is marked with its own lang attribute where it is shown.
// No em dashes or middle dots as separators (owner rule); en dashes only in numeric ranges.

import type { Lang } from "./dates.ts";

type Entry = { en: string; th: string };

export const STRINGS = {
  skip: { en: "Skip to content", th: "ข้ามไปยังเนื้อหา" },
  legal: {
    en: "Decision support only. Qualified counsel determines freedom to operate.",
    th: "ใช้สนับสนุนการตัดสินใจเท่านั้น ที่ปรึกษากฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO)",
  },
  legalData: {
    en: "{n} drugs, frozen {date}. Open data, no key.",
    th: "ยา {n} รายการ ล็อกข้อมูลเมื่อ {date} ข้อมูลเปิด ไม่ต้องใช้คีย์",
  },
  navMain: { en: "Main", th: "เมนูหลัก" },
  navDossiers: { en: "Dossiers", th: "แฟ้มข้อมูลยา" },
  navScout: { en: "Scout", th: "คัดเลือกยา" },
  navFto: { en: "FTO review", th: "ตรวจ FTO" },
  theme: { en: "Theme", th: "ธีม" },
  themeLight: { en: "Light theme", th: "ธีมสว่าง" },
  themeDark: { en: "Dark theme", th: "ธีมมืด" },
  language: { en: "Language", th: "ภาษา" },
  railLabel: { en: "Dossier modules", th: "โมดูลของแฟ้มข้อมูลยา" },
  modOverview: { en: "Overview", th: "ภาพรวม" },
  modMarket: { en: "Market", th: "ตลาด" },
  modScout: { en: "Product Scout", th: "คัดเลือกผลิตภัณฑ์" },
  modCompetitor: { en: "Competitor", th: "คู่แข่ง" },
  modScientific: { en: "Scientific", th: "วิทยาศาสตร์" },
  modRegulatory: { en: "Regulatory", th: "กำกับดูแล" },
  modPatent: { en: "Patent", th: "สิทธิบัตร" },
  modFto: { en: "FTO Workspace", th: "พื้นที่ทำงาน FTO" },
  modStudio: { en: "Decision Studio", th: "สตูดิโอตัดสินใจ" },
  notBuiltTitle: { en: "{name} is not built yet", th: "ส่วน {name} ยังไม่ได้สร้าง" },
  notBuiltBody: {
    en: "This place is planned for a later goal. Nothing is shown here, so nothing on this page can be mistaken for a finding.",
    th: "ส่วนนี้อยู่ในแผนของเป้าหมายถัดไป ยังไม่มีข้อมูลแสดงที่นี่ จึงไม่มีสิ่งใดในหน้านี้ที่อาจเข้าใจผิดว่าเป็นข้อค้นพบ",
  },
  backToOverview: { en: "Back to the overview", th: "กลับไปภาพรวม" },
  backToSearch: { en: "Back to search", th: "กลับไปหน้าค้นหา" },

  // loading and errors
  loading: { en: "Verifying the data pack", th: "กำลังตรวจสอบชุดข้อมูล" },
  packError: { en: "The data pack could not be opened", th: "เปิดชุดข้อมูลไม่ได้" },
  packErrorBody: {
    en: "Nothing is shown from a pack that fails verification. Reason:",
    th: "ระบบไม่แสดงข้อมูลจากชุดข้อมูลที่ตรวจสอบไม่ผ่าน เหตุผล:",
  },
  retry: { en: "Try again", th: "ลองอีกครั้ง" },

  // start page
  startTitle: { en: "Open one drug", th: "เปิดแฟ้มข้อมูลยา" },
  startLede: {
    en: "Search the {n} drugs in the frozen US forecast by name or UNII. No key and no account are needed.",
    th: "ค้นหายา {n} รายการในการพยากรณ์สหรัฐฯ ที่ล็อกไว้ ด้วยชื่อหรือรหัส UNII ไม่ต้องใช้คีย์หรือบัญชี",
  },
  searchLabel: { en: "Name, UNII or active moiety", th: "ชื่อ รหัส UNII หรือสารออกฤทธิ์" },
  searchHint: {
    en: "Names come from the released roster keys. Some entries are known only by UNII.",
    th: "ชื่อมาจากรหัสในรายชื่อที่เผยแพร่ บางรายการมีเพียงรหัส UNII",
  },
  resultsCount: { en: "{n} matches", th: "พบ {n} รายการ" },
  resultsCapped: { en: "Showing the first {k} of {n} matches. Narrow the search.", th: "แสดง {k} รายการแรกจาก {n} รายการ โปรดค้นหาให้แคบลง" },
  noMatch: {
    en: "No drug in this pack matches “{q}”. The pack holds only the frozen roster, so a drug outside it is not forecast.",
    th: "ไม่พบยาที่ตรงกับ “{q}” ในชุดข้อมูลนี้ ชุดข้อมูลมีเฉพาะรายชื่อที่ล็อกไว้ ยาที่อยู่นอกรายชื่อจึงไม่มีการพยากรณ์",
  },
  queueTitle: { en: "Top of the review queue at 24 months", th: "ยอดคิวตรวจที่ 24 เดือน" },
  queueMeta: { en: "{k} of {n} slots", th: "{k} จาก {n} ช่อง" },
  queueNote: {
    en: "Ordered by the registered model M3. One review in five.",
    th: "เรียงตามแบบจำลองที่ลงทะเบียน M3 ตรวจ 1 ใน 5",
  },
  colDrug: { en: "Drug", th: "ยา" },
  colUnii: { en: "UNII", th: "UNII" },
  colRank: { en: "Rank at 24 months", th: "อันดับที่ 24 เดือน" },
  colBudget: { en: "Review budget", th: "งบตรวจ" },
  resultsTable: { en: "Drugs found", th: "ยาที่พบ" },
  openDossier: { en: "Open dossier", th: "เปิดแฟ้มข้อมูล" },
  unniOnly: { en: "UNII {u}", th: "UNII {u}" },
  budgetInside: { en: "Inside budget", th: "อยู่ในงบตรวจ" },
  budgetBoundary: { en: "Boundary tie, partly inside", th: "เสมอที่เส้นแบ่ง อยู่ในงบบางส่วน" },
  budgetOutside: { en: "Outside budget", th: "อยู่นอกงบตรวจ" },

  // dossier
  crumbLabel: { en: "Breadcrumb", th: "เส้นทาง" },
  metaOrigin: { en: "Forecast origin", th: "วันตั้งต้นพยากรณ์" },
  metaRelease: { en: "Release", th: "รุ่นข้อมูล" },
  metaMarket: { en: "Market", th: "ตลาด" },
  metaMarketValue: { en: "US forecast, Thailand not forecast", th: "พยากรณ์สหรัฐฯ ไม่พยากรณ์ตลาดไทย" },
  metaUnii: { en: "UNII", th: "UNII" },
  metaNda: { en: "Baseline US applications", th: "ใบคำขอสหรัฐฯ ฐานเริ่มต้น" },
  metaNone: { en: "none recorded", th: "ไม่มีบันทึก" },
  chipTrackA: { en: "Frozen forecast, outcomes pending", th: "พยากรณ์ที่ล็อกแล้ว ผลจริงยังไม่ออก" },
  chipFixture: { en: "Fictional replay data", th: "ข้อมูลเล่นซ้ำสมมติ" },

  windowTitle: { en: "Launch window", th: "ช่วงเวลาเปิดตลาด" },
  windowMeta: { en: "Horizon 24 months", th: "ขอบเขต 24 เดือน" },
  windowLedeNone: {
    en: "The registered model covers the first final US generic approval up to the date below. Enter your launch target to see what is not covered.",
    th: "แบบจำลองที่ลงทะเบียนไว้ครอบคลุมการอนุมัติยาสามัญรายแรกในสหรัฐฯ ถึงวันที่ด้านล่าง ป้อนเป้าหมายเปิดตลาดของทีมเพื่อดูช่วงที่ไม่ครอบคลุม",
  },
  windowLedeGap: {
    en: "The registered model covers the first final US generic approval up to the date below. Your launch target is later.",
    th: "แบบจำลองที่ลงทะเบียนไว้ครอบคลุมการอนุมัติยาสามัญรายแรกในสหรัฐฯ ถึงวันที่ด้านล่าง เป้าหมายเปิดตลาดของทีมอยู่หลังจากนั้น",
  },
  windowLedeInside: {
    en: "The registered model covers the first final US generic approval up to the date below. Your launch target falls inside that span.",
    th: "แบบจำลองที่ลงทะเบียนไว้ครอบคลุมการอนุมัติยาสามัญรายแรกในสหรัฐฯ ถึงวันที่ด้านล่าง เป้าหมายเปิดตลาดของทีมอยู่ภายในช่วงนั้น",
  },
  lastSupported: { en: "Last supported US forecast date", th: "วันสุดท้ายที่พยากรณ์สหรัฐฯ รองรับ" },
  targetLabel: { en: "Team launch target", th: "เป้าหมายเปิดตลาดของทีม" },
  targetNotSet: { en: "Not set", th: "ยังไม่ได้ตั้ง" },
  targetInput: { en: "Launch target date", th: "วันเป้าหมายเปิดตลาด" },
  targetHint: {
    en: "Entered by you. It is not forecast and nothing is sent anywhere.",
    th: "ผู้ใช้เป็นผู้ป้อน ไม่มีการพยากรณ์ และไม่มีการส่งข้อมูลไปที่ใด",
  },
  targetClear: { en: "Clear target", th: "ล้างเป้าหมาย" },
  targetInvalid: { en: "Enter a real date.", th: "โปรดป้อนวันที่ที่ถูกต้อง" },
  targetBeforeOrigin: {
    en: "The target must be after the forecast origin, {date}.",
    th: "เป้าหมายต้องอยู่หลังวันตั้งต้นพยากรณ์ คือ {date}",
  },
  gapPill: { en: "{d} with no forecast", th: "{d} ที่ไม่มีการพยากรณ์" },
  insidePill: { en: "Inside the supported span", th: "อยู่ในช่วงที่รองรับ" },
  gapFoot: {
    en: "Nothing is forecast for the hatched period. Thai demand is unknown.",
    th: "ไม่มีการพยากรณ์สำหรับช่วงที่แรเงา ความต้องการยาในไทยไม่ทราบ",
  },
  insideFoot: {
    en: "The model covers a first US generic approval up to {date}. It says nothing about Thai demand or Thai approval.",
    th: "แบบจำลองครอบคลุมการอนุมัติยาสามัญรายแรกในสหรัฐฯ ถึง {date} ไม่ได้บอกอะไรเกี่ยวกับความต้องการยาหรือการอนุมัติในไทย",
  },
  noneFoot: {
    en: "Nothing is forecast after {date}. Thai demand is unknown.",
    th: "ไม่มีการพยากรณ์หลัง {date} ความต้องการยาในไทยไม่ทราบ",
  },
  tickOrigin: { en: "Forecast origin", th: "วันตั้งต้นพยากรณ์" },
  tick12: { en: "12 months", th: "12 เดือน" },
  tickLast: { en: "Last supported date", th: "วันสุดท้ายที่รองรับ" },
  tickTarget: { en: "Launch target", th: "เป้าหมายเปิดตลาด" },
  trackLabel: {
    en: "Timeline from {from} to {to}. Supported until {sup}. {tail}",
    th: "เส้นเวลาจาก {from} ถึง {to} รองรับถึง {sup} {tail}",
  },
  trackTailGap: { en: "Not covered from {sup} to the target {tgt}.", th: "ไม่ครอบคลุมตั้งแต่ {sup} ถึงเป้าหมาย {tgt}" },
  trackTailInside: { en: "The target {tgt} is inside the supported span.", th: "เป้าหมาย {tgt} อยู่ในช่วงที่รองรับ" },
  trackTailNone: { en: "No target is set.", th: "ยังไม่ได้ตั้งเป้าหมาย" },
  datesTable: { en: "Dates on the launch window", th: "วันที่บนช่วงเวลาเปิดตลาด" },
  colDate: { en: "Date", th: "วันที่" },
  colMeaning: { en: "Meaning", th: "ความหมาย" },
  meanOrigin: { en: "Forecast origin", th: "วันตั้งต้นพยากรณ์" },
  mean12: { en: "12 month horizon ends", th: "สิ้นสุดขอบเขต 12 เดือน" },
  meanLast: { en: "Last supported US forecast date", th: "วันสุดท้ายที่พยากรณ์สหรัฐฯ รองรับ" },
  meanTarget: { en: "Team launch target, entered by you, no forecast", th: "เป้าหมายเปิดตลาดของทีม ผู้ใช้ป้อน ไม่มีการพยากรณ์" },

  factsTitle: { en: "Key figures", th: "ตัวเลขสำคัญ" },
  factsMetaTrackA: { en: "Frozen {date}", th: "ล็อกเมื่อ {date}" },
  factsMetaFixture: { en: "Fictional data", th: "ข้อมูลสมมติ" },
  chanceLabel: { en: "Chance within {m} months", th: "โอกาสภายใน {m} เดือน" },
  chanceSub: {
    en: "First final US generic approval by {date}. M3 calibrated score.",
    th: "การอนุมัติยาสามัญรายแรกในสหรัฐฯ ภายใน {date} คะแนนที่ปรับเทียบแล้วของ M3",
  },
  queueLabel: { en: "Queue position at {m} months", th: "อันดับในคิวที่ {m} เดือน" },
  queueSub: { en: "{c} of {n} entries fit the budget", th: "งบตรวจครอบคลุม {c} จาก {n} รายการ" },
  rankValue: { en: "Rank {r} of {n}", th: "อันดับ {r} จาก {n}" },
  tagModel: { en: "Model output", th: "ผลจากแบบจำลอง" },
  citeLabel: { en: "Source {n}", th: "แหล่งข้อมูล {n}" },
  testedTitle: { en: "How the model was tested", th: "ทดสอบแบบจำลองอย่างไร" },
  testedBody: {
    en: "Registered benchmark on historical data (LOE-Bench), one review in five at 24 months: the model found {recall} of event rows, and {precision} of the reviewed rows had an event. Gain over the label-only baseline: {gain} percentage points (95% CI {ci}, H1 passed). The cohort has 4,639 drug-cutoff rows, 771 drugs, 368 event rows and 924 selected rows across cutoffs. The endpoint is a first final US generic approval. This describes a cohort, not the chance for one drug, and it says nothing about demand or Thai approval. The outcomes of this forecast are pending.",
    th: "เกณฑ์ทดสอบที่ลงทะเบียนไว้บนข้อมูลย้อนหลัง (LOE-Bench) เมื่อตรวจ 1 ใน 5 ที่ 24 เดือน: แบบจำลองพบ {recall} ของแถวที่มีเหตุการณ์ และ {precision} ของแถวที่ตรวจมีเหตุการณ์ ผลต่างจากเกณฑ์ฐานที่ใช้เพียงฉลาก {gain} จุดเปอร์เซ็นต์ (ช่วงเชื่อมั่น 95% {ci} ผ่าน H1) กลุ่มทดสอบมี 4,639 แถวยาตามจุดตัด 771 ยา 368 แถวที่มีเหตุการณ์ และ 924 แถวที่ถูกเลือกตลอดทุกจุดตัด จุดสิ้นสุดคือการอนุมัติยาสามัญรายแรกในสหรัฐฯ ผลนี้อธิบายกลุ่มยา ไม่ใช่โอกาสของยารายใดรายหนึ่ง และไม่ได้บอกอะไรเกี่ยวกับความต้องการยาหรือการอนุมัติในไทย ผลจริงของการพยากรณ์นี้ยังไม่ออก",
  },
  testedLinks: { en: "Method and registration", th: "วิธีการและการลงทะเบียน" },
  linkCard: { en: "Benchmark card", th: "บัตรเกณฑ์ทดสอบ" },
  linkRelease: { en: "Versioned release", th: "รุ่นที่เผยแพร่" },
  linkRegistration: { en: "Sealed registration receipt", th: "ใบรับลงทะเบียนที่ปิดผนึก" },

  actionsTitle: { en: "Next actions", th: "สิ่งที่ต้องทำต่อ" },
  actionsMeta: { en: "Not connected yet", th: "ยังไม่เชื่อมต่อ" },
  actionsBody: {
    en: "Reviewer tasks appear here when the FTO workspace is built. This panel is empty on purpose and holds no placeholder findings.",
    th: "งานของผู้ตรวจจะแสดงที่นี่เมื่อสร้างพื้นที่ทำงาน FTO แล้ว ช่องนี้ว่างโดยตั้งใจ และไม่มีข้อค้นพบสมมติ",
  },

  // evidence drawer
  drawerTitle: { en: "Source", th: "แหล่งข้อมูล" },
  close: { en: "Close", th: "ปิด" },
  dClaim: { en: "Claim", th: "ข้ออ้าง" },
  dRole: { en: "Role", th: "บทบาท" },
  dSource: { en: "Source file", th: "ไฟล์ต้นทาง" },
  dIssuer: { en: "Issuer", th: "ผู้เผยแพร่" },
  dEdition: { en: "Edition", th: "รุ่น" },
  dPublished: { en: "Published", th: "เผยแพร่เมื่อ" },
  dRetrieved: { en: "Retrieved", th: "ดึงเมื่อ" },
  dThrough: { en: "Evidence through", th: "หลักฐานถึงวันที่" },
  dLocator: { en: "Locator", th: "ตำแหน่ง" },
  dHash: { en: "SHA-256", th: "SHA-256" },
  dLink: { en: "Link", th: "ลิงก์" },
  dRights: { en: "Rights", th: "สิทธิ์" },
  dState: { en: "Check state", th: "สถานะการตรวจ" },
  roleObserved: { en: "Observed", th: "สังเกตได้" },
  roleModel: { en: "Model output", th: "ผลจากแบบจำลอง" },
  stateHash: { en: "Bytes match the release pin", th: "ไบต์ตรงกับค่าที่ล็อกไว้ในรุ่นข้อมูล" },
  stateSynthetic: { en: "Synthetic fixture", th: "ข้อมูลทดสอบสมมติ" },
  drawerNote: {
    en: "A matching hash shows the file is unchanged. A reviewer still checks that the passage supports the statement.",
    th: "แฮชที่ตรงกันแสดงว่าไฟล์ไม่เปลี่ยน ผู้ตรวจยังต้องตรวจว่าข้อความสนับสนุนข้อความที่อ้าง",
  },
  noLink: { en: "No public link for this fixture", th: "ไม่มีลิงก์สาธารณะสำหรับข้อมูลทดสอบนี้" },
  unknownDrug: { en: "This drug is not in the pack.", th: "ไม่มียานี้ในชุดข้อมูล" },
} satisfies Record<string, Entry>;

export type Key = keyof typeof STRINGS;

export function translate(lang: Lang, key: Key, vars: Record<string, string | number> = {}): string {
  const text: string = STRINGS[key][lang];
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}
