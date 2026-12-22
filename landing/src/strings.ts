// Every visible string on the public landing page, Thai first with an English counterpart.
// Keys are referenced from HTML through data-i18n / data-i18n-aria and from Svelte components through t().
// Tests enforce that every key has both languages and that no separator glyph slips in.
// The dormant page source is out of the build and has no entries in this catalogue.

export const strings = {
  "meta.landing.title": {
    th: "Market Window | จากข้อมูลสาธารณะ สู่ช่วงพยากรณ์ที่ระบุวันที่",
    en: "Market Window | From public records to a dated forecast window",
  },
  "meta.landing.desc": {
    th: "ค้นชื่อยาเพื่อดูแนวโน้มการใช้ยา คู่แข่ง และข้อมูลสิทธิบัตรจากแหล่งทางการ ก่อนตัดสินใจลงทุนศึกษาชีวสมมูล",
    en: "Review drug usage trends, competitors and patent records from official sources before investing in bioequivalence studies.",
  },
  "a11y.skip": { th: "ข้ามไปยังเนื้อหา", en: "Skip to content" },
  "lang.group": { th: "ภาษา", en: "Language" },
  "nav.group": { th: "เมนูหลัก", en: "Main" },
  "nav.manual": { th: "คู่มือ", en: "Manual" },
  "nav.product": { th: "ผลิตภัณฑ์", en: "Product" },
  "nav.sources": { th: "แหล่งข้อมูล", en: "Sources" },
  "nav.proof": { th: "หลักฐาน", en: "Evidence" },
  "nav.monitor": { th: "ติดตาม", en: "Monitor" },
  "nav.home": { th: "Market Window หน้าแรก", en: "Market Window home" },

  "hero.kicker": {
    th: "ข้อมูลตลาดยาจากแหล่งทางการ",
    en: "Drug market data from official sources",
  },
  "hero.title.l1": { th: "ตลาดยังรออยู่ไหม", en: "Will the market still be there" },
  "hero.title.l2": { th: "เมื่อยาของคุณพร้อมขาย", en: "when your generic is ready?" },
  "hero.sub": {
    th: "ค้นชื่อยาเพื่อดูแนวโน้มการใช้ยา คู่แข่ง และสิทธิบัตรจากแหล่งทางการ ก่อนลงทุนศึกษาชีวสมมูล",
    en: "Search a drug to see usage trends, competitors and patents from official sources before you fund a bioequivalence study.",
  },
  "hero.search.label": { th: "ชื่อยา (ชื่อตัวยาสำคัญ)", en: "Drug name (active ingredient)" },
  "hero.search.ph": { th: "เช่น metformin", en: "e.g. metformin" },
  "hero.search.go": { th: "ดูข้อมูลยา", en: "Open drug page" },
  "hero.search.group": { th: "ค้นหายา", en: "Drug search" },
  "hero.try": { th: "ลองดู", en: "Try" },
  "cta.app": { th: "เข้าใช้งานโปรแกรม", en: "Open app" },
  "hero.foot": {
    th: "ทุกตัวเลขมีวันที่และแหล่งที่มา ตรวจย้อนกลับได้",
    en: "Every figure carries a date and a source you can check",
  },

  "scene.sr": {
    th: "ภาพประกอบ: เส้นประวัติการใช้ยา ต่อด้วยเส้นค่ากลางการพยากรณ์และแถบช่วงพยากรณ์ 80% โดยมีแสงตกลงบนช่วงที่ตลาดยังเปิดอยู่",
    en: "Illustration: a past-usage line continued by a median forecast line and an 80% forecast band, with a beam of light on the period when the market is still open.",
  },
  "scene.label": { th: "ภาพประกอบ ไม่ใช่ข้อมูลของยาตัวใด", en: "Illustration, not data for any drug" },
  "scene.history": { th: "ประวัติการใช้ยา", en: "Past use" },
  "scene.band": { th: "ช่วงพยากรณ์ 80%", en: "80% forecast band" },
  "scene.window": { th: "ช่วงที่ตลาดยังเปิดอยู่", en: "While the market is still open" },
  "scene.today": { th: "วันนี้", en: "Today" },
  "scene.launch": { th: "ยาของคุณพร้อมขาย", en: "Your generic is ready" },

  "tour.title": {
    th: "ยาหนึ่งตัว สามคำถามที่ต้องตอบก่อนลงทุน",
    en: "One drug, three questions to answer before you invest",
  },
  "tour.lead": {
    th: "ภาพหน้าจอจริงของ metformin ที่ดึงข้อมูลจากแหล่งทางการเมื่อวันที่ 22\u00a0ธันวาคม\u00a02569",
    en: "Real screens for metformin, with data fetched from the official sources on 22 December 2026.",
  },
  "tour.steps": { th: "สามหัวข้อในหน้ายา", en: "Three sections of a drug page" },
  "tour.s1.h": { th: "ตลาด", en: "Market" },
  "tour.s1.p": {
    th: "ปริมาณยาที่โรงพยาบาลใน NHS England จ่ายออกรายเดือน พร้อมช่วงพยากรณ์ 80%",
    en: "Medicines issued by NHS England hospitals each month, with an 80% forecast band.",
  },
  "tour.s2.h": { th: "คู่แข่ง", en: "Competitors" },
  "tour.s2.p": {
    th: "ผู้ถือสิทธิ์ ANDA ที่ได้รับอนุมัติแล้ว พร้อมวันอนุมัติและความแรง",
    en: "Approved ANDA holders with approval dates and strengths.",
  },
  "tour.s3.h": { th: "สิทธิบัตร", en: "Patents" },
  "tour.s3.p": {
    th: "สิทธิบัตรใน Orange Book และเส้นเวลาวันหมดอายุ",
    en: "Orange Book patents and an expiry timeline.",
  },
  "tour.alt1": { th: "หน้าตลาดของ metformin ในโปรแกรม", en: "The market section of the metformin page in the app" },
  "tour.alt2": { th: "หน้าคู่แข่งของ metformin ในโปรแกรม", en: "The competitors section of the metformin page in the app" },
  "tour.alt3": { th: "หน้าสิทธิบัตรของ metformin ในโปรแกรม", en: "The patents section of the metformin page in the app" },

  "sources.title": {
    th: "ทุกแหล่งตอบหนึ่งคำถาม",
    en: "Every source answers one question",
  },
  "sources.lead": {
    th: "เมื่อเปิดหน้ายา Market Window เรียกแหล่งสาธารณะเหล่านี้โดยตรง และประทับวันเวลากับที่มาของทุกตัวเลข",
    en: "When you open a drug page, Market Window calls these public sources directly and stamps every figure with its date and origin.",
  },
  "sources.fig": { th: "แหล่งข้อมูลของ Market Window จัดตามคำถาม", en: "Market Window sources grouped by question" },
  "sources.q1": { th: "ความต้องการยังอยู่ไหม", en: "Is demand still there?" },
  "sources.q2": { th: "ใครอยู่ในตลาดแล้ว", en: "Who is already on the market?" },
  "sources.q3": { th: "อะไรอาจขวางทางเข้าตลาด", en: "What could block entry?" },
  "sources.q4": { th: "ใครกำลังวิจัยอยู่", en: "Who is researching it now?" },

  "monitor.kicker": { th: "ติดตามต่อเนื่อง", en: "Follow-up" },
  "monitor.title": { th: "รายงานตามรอบ สำหรับยาแต่ละตัว", en: "A report on a schedule, for each drug" },
  "monitor.p": {
    th: "Monitor ส่งรายงานรายวันหรือรายสัปดาห์เกี่ยวกับตลาดและสิทธิบัตรของยาที่คุณเลือก ทุกข้อมีลิงก์ไปยังแหล่งอ้างอิง",
    en: "Monitor writes a daily or weekly report on the market and patents of the drugs you choose. Every item links to its source.",
  },
  "monitor.status": {
    th: "อยู่ระหว่างพัฒนา ยังไม่ประกาศว่าเปิดใช้บนเว็บสาธารณะ",
    en: "In development. Availability on the public site has not been announced.",
  },
  "monitor.steps": { th: "ขั้นตอนของ Monitor", en: "How Monitor works" },
  "monitor.step1": { th: "เลือกยา", en: "Choose a drug" },
  "monitor.step2": { th: "เลือกรอบรายวันหรือรายสัปดาห์", en: "Pick daily or weekly" },
  "monitor.step3": { th: "อ่านรายงานพร้อมแหล่งอ้างอิง", en: "Read the cited report" },
  "monitor.note": { th: "แผนภาพขั้นตอน ไม่ใช่ตัวอย่างรายงาน", en: "Diagram of the steps, not a sample report" },
  "sources.openfda.desc": {
    th: "ข้อมูลการอนุมัติยาและผลิตภัณฑ์จาก FDA สหรัฐ",
    en: "US FDA drug approvals and product data",
  },
  "sources.orangebook.desc": {
    th: "สิทธิบัตรและความคุ้มครองตลาดของยาอ้างอิง",
    en: "Patents and market exclusivity on reference drugs",
  },
  "sources.drugsfda.desc": {
    th: "ผู้ถือสิทธิ์ ANDA และผลิตภัณฑ์ที่อนุมัติแล้ว",
    en: "ANDA holders and approved products",
  },
  "sources.trials.desc": {
    th: "การทดลองทางคลินิกที่กำลังเปิดรับผู้เข้าร่วม",
    en: "Clinical trials now recruiting participants",
  },
  "sources.nhs.desc": {
    th: "ปริมาณยาที่โรงพยาบาลจ่ายออกรายเดือน ใช้พยากรณ์ความต้องการ",
    en: "Monthly hospital medicine issues, used for demand forecasts",
  },
  "sources.moph.desc": {
    th: "ราคากลางจัดซื้อของกระทรวงสาธารณสุข",
    en: "Thai Ministry of Public Health procurement prices",
  },
  "sources.egp.desc": {
    th: "ประวัติการจัดซื้อจัดจ้างภาครัฐของไทย",
    en: "Thai public procurement award history",
  },
  "sources.lens.desc": {
    th: "เอกสารสิทธิบัตรฉบับเต็มสำหรับค้นหาข้อความ",
    en: "Full patent texts for passage search",
  },

  "proof.title": { th: "ถามแชตบอทไม่พอ", en: "Asking a chatbot is not enough" },
  "proof.lead.pre": {
    th: "เราถามแชตบอทสองรุ่นเกี่ยวกับยา",
    en: "We asked two chatbot models about the same",
  },
  "proof.lead.post": {
    th: "ตัวเดียวกัน โดยไม่ให้ใช้เครื่องมือหรือค้นเว็บ แล้วเทียบคำตอบกับข้อมูลทางการที่ Market Window ดึงมา",
    en: "drugs, with no tools or web search, then compared their answers with the official record Market Window fetched.",
  },
  "proof.ledger.cap": {
    th: "ตารางเปรียบเทียบจำนวนรายการจากแหล่งทางการกับคำตอบของแชตบอท",
    en: "Table comparing records from the official sources with the chatbot answers",
  },
  "proof.col.item": { th: "รายการ", en: "Record" },
  "proof.col.mw": { th: "Market Window", en: "Market Window" },
  "proof.col.mw.sub": { th: "จากแหล่งทางการ", en: "from official sources" },
  "proof.noTools": { th: "ไม่ใช้เครื่องมือ", en: "no tools" },
  "proof.row.patents": { th: "สิทธิบัตรใน Orange Book", en: "Orange Book patents" },
  "proof.row.sub": { th: "รวมทุกยาในชุดทดสอบ", en: "across the test drugs" },
  "proof.row.trials": { th: "การทดลองที่กำลังรับผู้เข้าร่วม", en: "Recruiting clinical trials" },
  "proof.row.anda": { th: "ผู้ถือสิทธิ์ ANDA", en: "ANDA holders" },
  "proof.row.anda.sub": { th: "ชื่อบริษัทหลังปรับรูปแบบแล้ว", en: "normalised company names" },
  "proof.cell.none": { th: "ไม่ระบุ", en: "none stated" },
  "proof.anda.from": { th: "จาก", en: "from" },
  "proof.anda.stated": { th: "ชื่อที่ระบุ", en: "stated names" },
  "proof.result": {
    th: "แหล่งทางการตอบกลับมาครบทุกตัวยา ส่วนแชตบอททั้งสองรุ่นไม่ระบุสิทธิบัตรหรือการทดลองที่กำลังรับผู้เข้าร่วมเลยสักรายการ",
    en: "The official sources returned the full record. Neither chatbot named a single patent or recruiting trial.",
  },
  "proof.result2": {
    th: "เฉพาะผู้ถือสิทธิ์ ANDA ที่ Claude ระบุได้บางส่วน แต่ตรงกับข้อมูลจริงเพียงส่วนน้อย",
    en: "Only Claude named any ANDA holders, and only a small share matched the official record.",
  },
  "proof.caveat.title": { th: "ข้อจำกัดของผลนี้", en: "What this result does not say" },
  "proof.caveat.body": {
    th: "แชตบอททั้งสองถูกถามโดยไม่ให้ใช้เครื่องมือหรือค้นเว็บ ผลนี้จึงไม่ได้บอกว่าแชตบอทที่เปิด web search จะตอบไม่ได้ และเป็นการทดสอบคำถามชุดเดียว หนึ่งครั้งต่อรุ่น",
    en: "Both chatbots were asked without tools or web search. This does not show that a chatbot with web search would fail. It is one prompt set, run once per model.",
  },
  "proof.evidence.link": {
    th: "อ่านผลการทดสอบฉบับเต็มและวิธีให้คะแนน",
    en: "Read the full results and scoring method",
  },
  "proof.evidence.newtab": { th: "เปิดในแท็บใหม่", en: "opens in a new tab" },

  "close.title.l1": { th: "ก่อนลงทุนหลายปี", en: "Before years of investment," },
  "close.title.l2": { th: "ให้เห็นตลาดก่อนตัดสินใจ", en: "see the market first" },
  "close.sub": {
    th: "ค้นชื่อยาตัวแรกของคุณ ทุกหน้าดึงข้อมูลสดและระบุแหล่งที่มา",
    en: "Search your first drug. Every page fetches live data and names its source.",
  },
  "close.legal": {
    th: "ใช้สนับสนุนการตัดสินใจเท่านั้น ที่ปรึกษากฎหมายเป็นผู้ตัดสินเรื่อง freedom to operate",
    en: "Decision support only. Qualified counsel determines freedom to operate.",
  },
  "footer.nav": { th: "ลิงก์ส่วนท้าย", en: "Footer" },
  "footer.tagline": {
    th: "ข้อมูลโอกาสทางยา จากสาธารณะ สู่การตัดสินใจที่มีหลักฐาน",
    en: "Pharmaceutical opportunity intelligence, from public records to evidence\u2011backed decisions.",
  },
  "footer.proof": { th: "ผลการทดสอบ", en: "Evidence" },
  "footer.sources": { th: "แหล่งข้อมูล", en: "Sources" },
  "footer.app": { th: "เข้าใช้งานโปรแกรม", en: "Open app" },
} as const;

export type StringKey = keyof typeof strings;
export type Lang = "th" | "en";
export type Localized = { readonly th: string; readonly en: string };
