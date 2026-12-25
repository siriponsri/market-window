export type Copy = readonly [th: string, en: string];
type Point = readonly [image: string, copy: Copy];

export const live = "/app/#/live/metformin";
const monitor = "/app/#/monitor";
const prepared = "/app/#/drug/U%3A53AXN4NNHX";

export const ui = {
  title: ["คู่มือ Market Window", "Market Window manual"],
  intro: ["ลองใช้ metformin เพื่อดูข้อมูลตลาด คู่แข่ง และสิทธิบัตร แล้วเปิดแหล่งอ้างอิงเพื่อตรวจข้อมูลด้วยตัวคุณเอง", "Follow metformin through the market, competitor and patent views, then check the original sources yourself."],
  steps: ["ขั้นตอนในคู่มือ", "Manual steps"],
  play: ["เล่น", "Play"], pause: ["พัก", "Pause"],
  prev: ["ก่อนหน้า", "Previous"], next: ["ถัดไป", "Next"],
  try: ["ลองในโปรแกรม", "Try it in the app"],
  skip: ["ข้ามไปยังคู่มือ", "Skip to the manual"],
  home: ["หน้าหลัก", "Home"],
  tools: ["เครื่องมืออื่น", "Other tools"],
  app: ["เข้าใช้งานโปรแกรม", "Open app"],
  unavailable: ["ไม่มีภาพประกอบสำหรับจุดนี้", "Screenshot unavailable for this point"],
} satisfies Record<string, Copy>;

export const steps: { title: Copy; brief: Copy; href: string; points: Point[] }[] = [
  {
    title: ["ค้นหายา", "Search for a drug"],
    brief: ["เริ่มที่ช่องค้นหาบนหน้าแรกของโปรแกรม", "Start with the search field on the app home page."],
    href: "/app/",
    points: [
      ["search", ["พิมพ์ชื่อยา เช่น metformin", "Type a drug name such as metformin."]],
      ["search", ["เลือกชื่อที่ตรงกับยาที่คุณต้องการจากผลค้นหา", "Choose the matching drug from the results."]],
      ["no-result", ["หากไม่พบยา ลองตรวจตัวสะกดหรือใช้ชื่อตัวยา", "If there is no match, check the spelling or search by active ingredient."]],
    ],
  },
  {
    title: ["อ่านสรุปของยา", "Read the drug overview"],
    brief: ["เริ่มจากตัวเลขและวันที่ที่ด้านบนของหน้ายา", "Start with the figures and dates at the top of the drug page."],
    href: live,
    points: [
      ["facts", ["ดูจำนวนผู้ถือ ANDA เพื่อทราบว่ามีผู้ถือใบอนุมัติยาสามัญในสหรัฐฯ กี่ราย", "Read the number of ANDA holders to see how many companies hold US generic approvals."]],
      ["facts", ["ดูวันหมดอายุสิทธิบัตรที่ใกล้ที่สุดในรายการ", "Find the next listed patent expiry."]],
      ["facts", ["ดูวันหมดอายุสิทธิบัตรครั้งสุดท้ายในรายการ", "Find the last listed patent expiry."]],
      ["facts", ["ดูจำนวนการทดลองทางคลินิกที่กำลังรับผู้เข้าร่วม", "Check the count of clinical trials that are recruiting."]],
      ["facts", ["ดูวันที่ดึงข้อมูลก่อนใช้ตัวเลข", "Check when the data was fetched before using the figures."]],
    ],
  },
  {
    title: ["อ่านกราฟตลาด", "Read the market chart"],
    brief: ["กราฟใช้ข้อมูลโรงพยาบาลของ NHS England อาจใช้เวลาโหลดตั้งแต่ 10 ถึงกว่า 25 วินาที", "The chart uses NHS England hospital data. It can take 10 to 25 seconds or longer to load."],
    href: live,
    points: [
      ["market", ["แท่งทึบคือข้อมูลย้อนหลังที่รายงานแล้ว", "Solid bars show reported historical data."]],
      ["market", ["แท่งลายเฉียงคือเดือนที่ข้อมูลยังเป็นเบื้องต้น", "Hatched bars show provisional months."]],
      ["market", ["เส้นแสดงค่ากลางของการพยากรณ์", "The line shows the central forecast."]],
      ["market", ["แถบ 80% แสดงช่วงความไม่แน่นอนของการพยากรณ์", "The 80% band shows forecast uncertainty."]],
    ],
  },
  {
    title: ["ดูราคาไทยและผลจัดซื้อ", "Check Thai prices and awards"],
    brief: ["เทียบรูปแบบยา ความแรง และหน่วยก่อนอ่านราคา", "Match the formulation, strength and unit before reading the price."],
    href: live,
    points: [
      ["prices", ["เลือกแถวของผลิตภัณฑ์ที่คุณต้องการดู", "Select the row for the product you mean."]],
      ["prices", ["อ่านราคากลางและหน่วยในแถวเดียวกัน", "Read the reference price and its unit in the same row."]],
      ["awards", ["ในผลจัดซื้อ e-GP ให้ดูหน่วยงานผู้ซื้อ", "In the e-GP awards, look for the purchasing agency."]],
      ["awards", ["ตรวจยอดที่ตกลงซื้อในแถวของโครงการ", "Check the agreed amount in the project row."]],
      ["awards", ["อ่านชื่อผู้ชนะในแถวเดียวกัน", "Read the winner in that same row."]],
    ],
  },
  {
    title: ["ดูคู่แข่งและสิทธิบัตร", "Review competitors and patents"],
    brief: ["ดูรายการอนุมัติและวันที่ในหน้าข้อมูลของยา", "Review the approvals and dates shown on the drug page."],
    href: live,
    points: [
      ["competitors", ["เปิดรายการทั้งหมดเพื่อดูผู้ถือ ANDA เพิ่มเติม", "Expand the full list to see more ANDA holders."]],
      ["patents", ["อ่านไทม์ไลน์และดูคำอธิบายว่าเครื่องหมายใดแทนสิทธิบัตรหรือสิทธิผูกขาด", "Use the timeline legend to distinguish patent and exclusivity dates."]],
      ["patents", ["เปิดลิงก์ของรายการเพื่ออ่านข้อมูลจากต้นทาง", "Open the linked record to check the original source."]],
    ],
  },
  {
    title: ["เปิดแฟ้มข้อมูลยา", "Open a prepared dossier"],
    brief: ["มีแฟ้มพร้อมใช้ 651 ตัวยา ตัวอย่างนี้ใช้ semaglutide", "There are prepared dossiers for 651 drugs. This example uses semaglutide."],
    href: prepared,
    points: [
      ["prepared", ["ดูค่าพยากรณ์และวันที่ตัดข้อมูลก่อนอ่านหน้าอื่น", "Read the forecast and the data cutoff before the other pages."]],
      ["medicaid", ["หน้าตลาดแสดงการจ่ายยาในโครงการ Medicaid ของสหรัฐฯ ซึ่งเป็นผู้จ่ายรายเดียว ไม่ใช่ยอดขายทั้งประเทศ", "Market shows US Medicaid use. This is one payer programme and not total national sales."]],
      ["england", ["บางตัวยามีข้อมูลการจ่ายยานอกโรงพยาบาลในอังกฤษด้วย เป็นราคายาตามบัญชีก่อนหักส่วนลด", "Some drugs also show community dispensing in England, at the listed price before discounts."]],
      ["approvals", ["หน้าขึ้นทะเบียนแสดงวันที่ FDA อนุมัติครั้งแรก พร้อมลิงก์ไปหน้าของ FDA", "Regulatory shows the first FDA approval date of each application, with a link to the FDA page."]],
      ["studies", ["หน้าวิทยาศาสตร์แสดงกลไกการออกฤทธิ์และการศึกษาที่ลงทะเบียนไว้ กดเลข NCT เพื่ออ่านต้นฉบับ", "Scientific lists mechanisms and registered studies. Select an NCT number to read the original record."]],
      ["documents", ["ดาวน์โหลดเอกสาร PDF ภาษาไทยหรืออังกฤษเพื่อส่งต่อให้ทีม", "Download a PDF in Thai or English to share with your team."]],
    ],
  },
  {
    title: ["ทบทวนและส่งต่องาน", "Review and hand over your work"],
    brief: ["งานทบทวนและเอกสารฉบับร่างเก็บไว้ในอุปกรณ์ของคุณ ไม่ส่งขึ้นเซิร์ฟเวอร์", "Your reviews and drafts stay on your device and are not sent to a server."],
    href: "/app/#/papers",
    points: [
      ["review-name", ["ในหน้า FTO ให้ใส่ชื่อผู้ทบทวนก่อนเริ่มบันทึกผล", "On the FTO page, enter the reviewer's name before you record a result."]],
      ["review", ["อ่านข้อความข้อถือสิทธิ แล้วกดยืนยัน หรือแจ้งประเด็นพร้อมเหตุผล", "Read the claim text, then verify the row or flag an issue with a reason."]],
      ["papers", ["เปิดเอกสารงานของยา แล้วเลือกประเภทเอกสาร", "Open the working documents of the drug and choose a type."]],
      ["letter", ["เลือกผู้รับและรายการที่จะแนบ แล้วพิมพ์หรือบันทึกเป็น PDF", "Choose the recipient and the records to enclose, then print or save a PDF."]],
      ["workspace", ["สำรองงานเป็นไฟล์เดียว แล้วเปิดต่อในอุปกรณ์เครื่องอื่น", "Back up your work to one file and open it again on another device."]],
    ],
  },
  {
    title: ["ติดตามยาใน Monitor", "Follow a drug in Monitor"],
    brief: ["ตั้งรอบติดตามหรือเลือกยาที่อยู่ในรายการเพื่ออ่านรายงาน", "Set a reporting schedule or choose an existing drug to read its report."],
    href: monitor,
    points: [
      ["monitor-typed", ["กรอกชื่อยาในแบบฟอร์มเพิ่มรายการ", "Enter the drug name in the add form."]],
      ["monitor", ["เลือกทุกวันหรือทุกสัปดาห์ ถ้าเลือกทุกสัปดาห์ให้ระบุวัน แล้วกดเพิ่มในรายการติดตาม", "Choose daily or weekly. For weekly reports, choose the weekday, then select Add to watch list."]],
      ["monitor", ["ข้อจำกัด: ติดตามได้สูงสุด 10 รายการ เพิ่มใหม่ได้ 2 รายการต่อวัน หมดอายุใน 30 วันหากไม่มีการอัปเดต ผู้ใช้ทั่วไปไม่สามารถลบรายการได้", "Limits: up to 10 active items, 2 new per day, 30 days until expiry unless refreshed. Additions cannot be deleted by the public."]],
      ["watch", ["เลือกดูรายงานของยาในรายการติดตาม", "Choose View report for a drug in the watch list."]],
      ["report", ["เปิดแหล่งอ้างอิงและตรวจว่ารองรับข้อความในรายงาน", "Open the citations and check that they support the report."]],
    ],
  },
  {
    title: ["เข้าใจขอบเขตของผล", "Understand the limits"],
    brief: ["ใช้ข้อมูลเพื่อเตรียมคำถามและรวบรวมหลักฐานประกอบการตัดสินใจ", "Use the information to prepare questions and gather evidence for a decision."],
    href: monitor,
    points: [
      ["limits", ["ใช้สนับสนุนการตัดสินใจเท่านั้น ที่ปรึกษากฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO)", "Use the results for decision support only. Qualified counsel determines freedom to operate."]],
      ["report-summary", ["ตรวจสรุปจาก AI กับแหล่งอ้างอิงก่อนนำไปใช้", "Check the AI summary against its cited sources before relying on it."]],
    ],
  },
];

export const railLabels: Copy[] = [
  ["ค้นหายา", "Search"],
  ["สรุปข้อมูลยา", "Overview"],
  ["กราฟตลาด", "Market chart"],
  ["ราคาและจัดซื้อ", "Thai prices"],
  ["คู่แข่งและสิทธิบัตร", "Patents"],
  ["แฟ้มข้อมูลยา", "Dossiers"],
  ["ส่งต่องาน", "Hand-over"],
  ["ติดตามยา", "Monitor"],
  ["ขอบเขตของผล", "Limits"],
];

export const tools: [string, Copy][] = [
  ["Scout", ["สำรวจรายการยาตามเกณฑ์ที่คุณให้น้ำหนัก", "Explore the drug shortlist using criteria you can weight."]],
  ["Patent", ["อ่านรายการสิทธิบัตรและหลักฐานที่เชื่อมกับแต่ละรายการ", "Read patent records and their linked evidence."]],
  ["Passages", ["ค้นหาข้อความที่เกี่ยวข้องในเอกสารสิทธิบัตร", "Locate relevant passages in patent documents."]],
  ["FTO review", ["ตรวจหลักฐานในรายการทบทวนเพื่อส่งต่อให้ที่ปรึกษากฎหมาย", "Review evidence in the checklist for referral to counsel."]],
  ["Portfolio", ["นำเข้ารายชื่อยาของคุณและตรวจรายการที่จับคู่", "Import your drug list and review the matches."]],
  ["Historical replay", ["เปิดกรณีย้อนหลังเพื่อดูผลในชุดทดสอบ", "Open historical cases to inspect the benchmark results."]],
];

export const openingScenes: Record<string, string[]> = {
  "step-1": ["search-empty", "search-partial"],
  "step-5": ["competitors-closed"],
  "step-8": ["monitor-empty"],
};
