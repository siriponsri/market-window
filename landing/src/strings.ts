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
  "nav.risk": { th: "ความเสี่ยง", en: "Risk" },
  "nav.sources": { th: "แหล่งข้อมูล", en: "Sources" },
  "nav.proof": { th: "หลักฐาน", en: "Evidence" },
  "nav.home": { th: "Market Window หน้าแรก", en: "Market Window home" },

  "hero.kicker": {
    th: "ข้อมูลตลาดยาสำหรับการตัดสินใจลงทุน",
    en: "Pharmaceutical market intelligence for investment decisions",
  },
  "hero.title.l1": { th: "ตลาดยังรออยู่ไหม", en: "Will the market still be there" },
  "hero.title.l2": { th: "เมื่อยาของคุณพร้อมขาย", en: "when your generic is ready?" },
  "hero.sub": {
    th: "ค้นชื่อยาเพื่อดูแนวโน้มการใช้ยา คู่แข่ง และข้อมูลสิทธิบัตรจากแหล่งทางการ ก่อนตัดสินใจลงทุนศึกษาชีวสมมูล",
    en: "Search by drug name to review usage trends, competitors and patent records from official sources before investing in bioequivalence studies.",
  },
  "cta.app": { th: "เข้าใช้งานโปรแกรม", en: "Open app" },
  "cta.how": { th: "ดูว่าทำงานอย่างไร", en: "See how it works" },
  "hero.foot": {
    th: "ทุกตัวเลขมีวันที่และแหล่งที่มา ตรวจย้อนกลับได้",
    en: "Every figure carries a date and a source you can check",
  },

  "risk.title": {
    th: "สองความเสี่ยงที่ทำให้การลงทุนหลายปีพลาดได้",
    en: "Two risks that can undo years of investment",
  },
  "risk.a.h.l1": { th: "ศึกษาชีวสมมูลหลายปี", en: "Years of bioequivalence work," },
  "risk.a.h.l2": { th: "แต่ตลาดอาจไปต่อแล้ว", en: "and the market may have moved on" },
  "risk.a.p": {
    th: "กว่ายาจะผ่านการศึกษาและพร้อมยื่นจดทะเบียน คู่แข่งอาจเข้าตลาดไปก่อนแล้ว หรือราคาที่เคยคำนวณไว้ก็ใช้ไม่ได้อีก",
    en: "By the time the studies are done and the filing is ready, a competitor may already be on the market, or the price you modelled may no longer hold.",
  },
  "risk.b.h.l1": { th: "ที่ปรึกษา freedom to operate มีน้อย", en: "Few freedom-to-operate reviewers," },
  "risk.b.h.l2": { th: "หลักฐานกระจายหลายสำนักงาน", en: "and evidence scattered across patent offices" },
  "risk.b.p": {
    th: "ทีมต้องไล่เก็บข้อมูลสิทธิบัตรจากหลายสำนักงานด้วยมือ ก่อนจะส่งให้ที่ปรึกษาตรวจสอบได้สักครั้ง",
    en: "Teams gather patent records from office after office by hand before counsel can review a single question.",
  },

  "peak.title.l1": { th: "จากข้อมูลสาธารณะที่กระจัดกระจาย", en: "From scattered public records" },
  "peak.title.l2": {
    th: "สู่ช่วงพยากรณ์ที่ระบุวันที่และแหล่งที่มาทุกจุด",
    en: "to a forecast window where every point carries a date and a source",
  },
  "peak.desc": {
    th: "ทุกจุดคือข้อมูลหนึ่งชิ้น เมื่อรวมกันจะเห็นทั้งแนวโน้มและความไม่แน่นอนที่ยังเหลืออยู่",
    en: "Each point is one piece of evidence. Together they show the trend and the uncertainty that remains.",
  },
  "peak.tag": { th: "ช่วงพยากรณ์ 80%", en: "80% forecast band" },
  "peak.axis.today": { th: "วันนี้", en: "Today" },
  "peak.axis.future": { th: "อนาคต", en: "Ahead" },
  "peak.sr": {
    th: "ภาพประกอบ: เส้นค่ากลางการพยากรณ์พร้อมแถบช่วงพยากรณ์ 80% บนแกนเวลาจากวันนี้ไปข้างหน้า",
    en: "Illustration: a median forecast line with an 80% forecast band on a time axis running from today into the future.",
  },

  "sources.title": {
    th: "ดึงตอนเปิดหน้า ไม่ใช่ข้อมูลที่เตรียมไว้",
    en: "Fetched when the page opens, not prepared in advance",
  },
  "sources.lead": {
    th: "ทุกครั้งที่เปิด dossier Market Window จะเรียกข้อมูลจากแหล่งสาธารณะเหล่านี้โดยตรง แล้วประทับวันเวลาและที่มาของทุกตัวเลข",
    en: "Every time a Market Window dossier opens, it calls these public sources directly and stamps each figure with its date and origin.",
  },
  "sources.fig": { th: "แหล่งข้อมูลสดของ Market Window", en: "Market Window live data sources" },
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
    th: "จำนวนใบสั่งยารายเดือนสำหรับพยากรณ์ความต้องการ",
    en: "Monthly prescribing volumes for demand forecasts",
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
  "proof.row.sub": { th: "ต่อยาในชุดทดสอบ", en: "across the test drugs" },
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
    th: "เปิด dossier แรกของคุณ ทุกหน้าดึงข้อมูลสดและระบุแหล่งที่มา",
    en: "Open your first dossier. Every page fetches live data and names its source.",
  },
  "close.legal": {
    th: "ใช้สนับสนุนการตัดสินใจเท่านั้น ที่ปรึกษากฎหมายเป็นผู้ตัดสินเรื่อง freedom to operate",
    en: "Decision support only. Qualified counsel determines freedom to operate.",
  },
  "footer.nav": { th: "ลิงก์ส่วนท้าย", en: "Footer" },
  "footer.tagline": {
    th: "ข้อมูลโอกาสทางยา จากสาธารณะ สู่การตัดสินใจที่มีหลักฐาน",
    en: "Pharmaceutical opportunity intelligence, from public records to evidence-backed decisions.",
  },
  "footer.proof": { th: "ผลการทดสอบ", en: "Evidence" },
  "footer.sources": { th: "แหล่งข้อมูล", en: "Sources" },
  "footer.app": { th: "เข้าใช้งานโปรแกรม", en: "Open app" },
} as const;

export type StringKey = keyof typeof strings;
export type Lang = "th" | "en";
export type Localized = { readonly th: string; readonly en: string };
