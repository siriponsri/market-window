<script lang="ts">
  import SourceCell from "../SourceCell.svelte";
  import PageHeader from "../../PageHeader.svelte";
  import type { ProjectedRow } from "../../../lib/g3/index.ts";
  import type { ViewProps } from "../a/ModuleHost.svelte";
  import { formatDay } from "../../../lib/dates.ts";
  import { drugHash, drugName, returnToOverview, tr } from "../../../lib/state.svelte.ts";
  import SourceDrawer, { type DrawerEntry, type RichSource } from "./SourceDrawer.svelte";
  import ForecastPanel from "../../forecast/ForecastPanel.svelte";
  import ThaiPrices from "./ThaiPrices.svelte";
  import CoverageChips, { allSources, coverageLabel } from "./CoverageChips.svelte";

  let { model, lang, drugId, target = "" }: ViewProps = $props();

  const S = {
    en: {
      title: "Market",
      lede: "Observed market evidence, one measure at a time. Each measure keeps its own unit, payer or channel and denominator. In the observed panels below, nothing is a revenue figure and nothing after the last observation is estimated. The launch forecast panel below them is separate and labels every value as measured, calibrated, scenario or unavailable.",
      forecastTitle: "NHS England forecast",
      forecastOther: "NHS England forecasts for 12 other medicines, not this drug",
      forecastNotThai: "NHS England data do not measure demand in Thailand.",
      thaiAbsent: "Thai evidence is unavailable in this view. NHS England data do not measure Thai demand.",
      observedSummary: "Observed source records",
      answerTitle: "What the evidence covers",
      answerMeta: "Observed rows only",
      answerSentence: "Every value below was reported by its source for the period shown. Where a source did not report a period, the line breaks and the table says why.",
      howToReadTitle: "How to read this evidence",
      factTerritory: "Territory",
      factMeasures: "Measures, each on its own scale",
      factLast: "Last observation",
      factEdition: "Evidence edition",
      asOf: "as of",
      separateTitle: "Separate measures",
      separateBody: "Prescriptions, reimbursement, shortage notices, procurement awards and prevalence are different quantities with different units and denominators. They are never drawn on one axis, added together or converted into revenue. Procurement and prevalence figures are not sales.",
      fixtureChip: "Fixture data (synthetic), not live coverage",
      scopedChip: "Captured sample, full coverage not measured",
      back: "Back to the dossier",
      quarterlyTitle: "Quarterly series",
      territory: "Territory",
      measure: "Measure",
      unit: "Unit",
      channel: "Payer or channel",
      period: "Period",
      coverage: "Coverage",
      lastObs: "Last observation",
      series: "Series",
      value: "Value",
      state: "State",
      source: "Source",
      sourceFor: "Source for {what}",
      seriesSources: "Sources for this panel",
      range: "{a} to {b}",
      keyTitle: "States used in this panel",
      keyNote: "A line joins two points only when both quarters are reported and adjacent. The strip under the chart shows the state of every period for each series.",
      noValue: "No value",
      tableTitle: "Table equivalent",
      chartLabel: "Chart of {measure} ({unit}) for {territory}.",
      lanes: "Data state by period",
      lastObsLine: "Last observation {p}",
      axisUnit: "Unit: {u}",
      axisMillions: "Unit: million {u}, labels rounded. Exact values are in the table below the chart.",
      covReported: "Reported",
      covZero: "Reported zero",
      covSuppressed: "Suppressed by the source",
      covMissing: "Missing quarter",
      covAfter: "After the last observation",
      covUnavailable: "Source unavailable",
      covUnknown: "State not recognised",
      defReported: "A value the source reported for this period.",
      defZero: "The source reported zero. This is a value, not a gap.",
      defSuppressed: "The source withheld this value, usually for small numbers.",
      defMissing: "The source has no row for this quarter.",
      defAfter: "The period falls after the last observation, so nothing is known.",
      defUnavailable: "The source could not be read for this period.",
      singlesTitle: "Single-period measures",
      singlesMeta: "One observation each, so no trend is drawn",
      singlesShortage: "A shortage notice is a regulator listing. It is not a measure of sales or supply.",
      singlesPrevalence: "Prevalence is a population rate. It is not demand or revenue.",
      awardsTitle: "Procurement awards",
      awardsMeta: "Awarded values, not sales",
      awardsNote: "An award is counted once. A tender that covers several drugs stays at tender level and no share is assigned to this drug.",
      colAward: "Award",
      colOriginal: "Original name",
      colLevel: "Level",
      colAmount: "Amount",
      colQty: "Quantity and pack",
      colPrice: "Item price",
      fy: "Fiscal year {y} (Buddhist Era)",
      project: "Project",
      contract: "Contract",
      lot: "Lot",
      levelItem: "Item level",
      levelTender: "Tender level, not allocated",
      tenderCovers: "Covers {n} drugs. No share is assigned to this drug.",
      itemAmount: "Awarded value for this item",
      tenderAmount: "Whole tender value",
      qty: "Quantity {q}",
      pack: "Pack {p}",
      notStated: "Not stated",
      pricePer: "{p} {c} per pack ({k})",
      priceNone: "Not computed: needs quantity, pack and currency",
      dup: "{n} duplicate row counted once",
      dupMany: "{n} duplicate rows counted once",
      tasksTitle: "Open tasks",
      noTasks: "No open task for this view.",
      basisTitle: "Edition and sources",
      edition: "Edition",
      sourceHead: "Source",
      locatorHead: "Locator",
      coverageHead: "Coverage state",
      coverageNone: "Not reported",
      noSources: "No source is listed for this view.",
      empty: "No market rows for this drug, territory and evidence date. Nothing is estimated.",
      statusUnavailable: "This view is unavailable for this edition. Nothing is shown.",
      statusIncompatible: "The installed edition is not compatible with the base pack, so the view stays closed.",
      statusPartial: "Only part of the market evidence is available for this edition.",
      noReader: "The Market reader is not installed in this build. Nothing is shown, so nothing here can be mistaken for a result.",
      failed: "Market could not be read.",
      loading: "Loading Market",
      scroll: "Chart, scrolls sideways on narrow screens",
      noRowSource: "No source",
      packsTitle: "Packs at a glance",
      packsMeta: "One row per pack",
      colPack: "Pack",
      colMeasureUnit: "Measure and unit",
      colLatest: "Latest observed value",
      colDirection: "Direction",
      colStatus: "Data status",
      colSourceState: "Source status",
      dirRise: "rising",
      dirFall: "falling",
      dirFlat: "flat",
      pickPack: "Show this pack",
      obsRows: "Observed values, {n} rows",
      packSummaryLine: "{t} ({c}), {m}, {u}, {r}, last observation {l}",
      nationalNote: "US Medicaid only, added up over {n} package codes that carry this ingredient, including generics. Small counts that CMS withheld are left out, so the true total can be higher. This is not the whole US market, not Thai demand and not a forecast.",
      nationalMoney: "The amounts include dispensing fees and come before manufacturer rebates.",
      englandNote: "Items dispensed in the community in England. Substance codes added up for this drug: {n}. Medicines given in hospitals are left out. NHSBSA publishes these tables as management information, not as an official statistic. This is not Thai demand and not a forecast.",
      englandMoney: "Net ingredient cost is the list price before discounts, without dispensing fees.",
    },
    th: {
      title: "ตลาด",
      lede: "หลักฐานตลาดที่สังเกตได้ ทีละตัวชี้วัด แต่ละตัวมีหน่วย ผู้จ่ายหรือช่องทาง และตัวหารของตัวเอง ในแผงข้อมูลที่สังเกตได้ด้านล่าง ไม่มีตัวเลขใดเป็นรายได้ และไม่มีการประมาณค่าหลังการสังเกตล่าสุด ส่วนแผงการพยากรณ์ตอนเปิดตลาดที่อยู่ด้านล่างแยกต่างหาก และระบุทุกค่าว่าวัดได้ ปรับเทียบ สถานการณ์สมมติ หรือไม่มีข้อมูล",
      forecastTitle: "การพยากรณ์ของ NHS England",
      forecastOther: "การพยากรณ์ของ NHS England สำหรับยาอื่น 12 รายการ ไม่ใช่ยานี้",
      forecastNotThai: "ข้อมูล NHS England ไม่ได้วัดความต้องการในประเทศไทย",
      thaiAbsent: "ไม่มีหลักฐานของไทยในมุมมองนี้ ข้อมูล NHS England ไม่ได้วัดความต้องการในประเทศไทย",
      observedSummary: "ข้อมูลที่แหล่งข้อมูลรายงาน",
      answerTitle: "หลักฐานนี้ครอบคลุมอะไร",
      answerMeta: "เฉพาะแถวที่สังเกตได้",
      answerSentence: "ทุกค่าด้านล่างมาจากที่แหล่งข้อมูลรายงานไว้สำหรับช่วงเวลาที่แสดง หากแหล่งข้อมูลไม่ได้รายงานช่วงใด เส้นจะขาดและตารางจะบอกเหตุผล",
      howToReadTitle: "วิธีอ่านหลักฐานนี้",
      factTerritory: "พื้นที่",
      factMeasures: "ตัวชี้วัด แต่ละตัวมีสเกลของตัวเอง",
      factLast: "การสังเกตล่าสุด",
      factEdition: "รุ่นหลักฐาน",
      asOf: "ณ วันที่",
      separateTitle: "ตัวชี้วัดแยกกัน",
      separateBody: "จำนวนใบสั่งยา ยอดเบิกจ่ายคืน ประกาศภาวะขาดแคลน ผลการจัดซื้อจัดจ้าง และความชุกของโรค เป็นปริมาณคนละอย่าง มีหน่วยและตัวหารต่างกัน จึงไม่วาดบนแกนเดียวกัน ไม่รวมกัน และไม่แปลงเป็นรายได้ ตัวเลขการจัดซื้อและความชุกไม่ใช่ยอดขาย",
      fixtureChip: "ข้อมูลตัวอย่างสมมติ ไม่ใช่ความครอบคลุมจริง",
      scopedChip: "ตัวอย่างที่เก็บมา ยังไม่ได้วัดความครอบคลุมทั้งหมด",
      back: "กลับไปแฟ้มข้อมูลยา",
      quarterlyTitle: "อนุกรมรายไตรมาส",
      territory: "พื้นที่",
      measure: "ตัวชี้วัด",
      unit: "หน่วย",
      channel: "ผู้จ่ายหรือช่องทาง",
      period: "ช่วงเวลา",
      coverage: "ความครอบคลุม",
      lastObs: "การสังเกตล่าสุด",
      series: "อนุกรม",
      value: "ค่า",
      state: "สถานะ",
      source: "แหล่งที่มา",
      sourceFor: "แหล่งที่มาของ {what}",
      seriesSources: "แหล่งที่มาของแผงนี้",
      range: "{a} ถึง {b}",
      keyTitle: "สถานะที่ใช้ในแผงนี้",
      keyNote: "เส้นจะเชื่อมสองจุดก็ต่อเมื่อทั้งสองไตรมาสมีรายงานและอยู่ติดกัน แถบใต้แผนภูมิแสดงสถานะของทุกช่วงเวลาของแต่ละอนุกรม",
      noValue: "ไม่มีค่า",
      tableTitle: "ตารางที่เทียบเท่ากับแผนภูมิ",
      chartLabel: "แผนภูมิ{measure} (หน่วย {unit}) ของ{territory}",
      lanes: "สถานะข้อมูลตามช่วงเวลา",
      lastObsLine: "สังเกตล่าสุด {p}",
      axisUnit: "หน่วย: {u}",
      axisMillions: "หน่วย: ล้าน {u} ตัวเลขบนกราฟปัดเศษ ค่าที่แน่นอนอยู่ในตารางใต้กราฟ",
      covReported: "มีรายงาน",
      covZero: "รายงานเป็นศูนย์",
      covSuppressed: "แหล่งข้อมูลปิดบังค่า",
      covMissing: "ไม่มีข้อมูลไตรมาสนี้",
      covAfter: "หลังการสังเกตล่าสุด",
      covUnavailable: "แหล่งข้อมูลใช้ไม่ได้",
      covUnknown: "ไม่รู้จักสถานะนี้",
      defReported: "ค่าที่แหล่งข้อมูลรายงานสำหรับช่วงเวลานี้",
      defZero: "แหล่งข้อมูลรายงานว่าเป็นศูนย์ นี่คือค่า ไม่ใช่ช่องว่าง",
      defSuppressed: "แหล่งข้อมูลไม่เปิดเผยค่านี้ มักเป็นเพราะจำนวนน้อย",
      defMissing: "แหล่งข้อมูลไม่มีแถวสำหรับไตรมาสนี้",
      defAfter: "ช่วงเวลานี้อยู่หลังการสังเกตล่าสุด จึงยังไม่ทราบค่า",
      defUnavailable: "อ่านแหล่งข้อมูลสำหรับช่วงเวลานี้ไม่ได้",
      singlesTitle: "ตัวชี้วัดช่วงเดียว",
      singlesMeta: "แต่ละตัวมีหนึ่งค่า จึงไม่วาดแนวโน้ม",
      singlesShortage: "ประกาศภาวะขาดแคลนคือรายการจากหน่วยงานกำกับดูแล ไม่ใช่ตัววัดยอดขายหรือปริมาณการจัดหา",
      singlesPrevalence: "ความชุกคืออัตราในประชากร ไม่ใช่ความต้องการหรือรายได้",
      awardsTitle: "ผลการจัดซื้อจัดจ้าง",
      awardsMeta: "มูลค่าที่ได้รับรางวัล ไม่ใช่ยอดขาย",
      awardsNote: "นับผลการจัดซื้อหนึ่งรายการเพียงครั้งเดียว การประกวดราคาที่รวมหลายรายการยาคงอยู่ที่ระดับการประกวดราคา และไม่แบ่งส่วนใดให้ยานี้",
      colAward: "ผลการจัดซื้อ",
      colOriginal: "ชื่อเดิม",
      colLevel: "ระดับ",
      colAmount: "จำนวนเงิน",
      colQty: "จำนวนและขนาดบรรจุ",
      colPrice: "ราคาต่อรายการ",
      fy: "ปีงบประมาณ {y} (พ.ศ.)",
      project: "โครงการ",
      contract: "สัญญา",
      lot: "ล็อต",
      levelItem: "ระดับรายการ",
      levelTender: "ระดับการประกวดราคา ไม่แบ่งส่วน",
      tenderCovers: "ครอบคลุม {n} รายการยา ไม่แบ่งส่วนใดให้ยานี้",
      itemAmount: "มูลค่าที่ได้รับรางวัลของรายการนี้",
      tenderAmount: "มูลค่ารวมของการประกวดราคา",
      qty: "จำนวน {q}",
      pack: "ขนาดบรรจุ {p}",
      notStated: "ไม่ระบุ",
      pricePer: "{p} {c} ต่อบรรจุภัณฑ์ ({k})",
      priceNone: "ยังไม่คำนวณ: ต้องมีจำนวน ขนาดบรรจุ และสกุลเงิน",
      dup: "แถวซ้ำ {n} แถว นับเพียงครั้งเดียว",
      dupMany: "แถวซ้ำ {n} แถว นับเพียงครั้งเดียว",
      tasksTitle: "งานที่ยังเปิดอยู่",
      noTasks: "ไม่มีงานที่เปิดอยู่สำหรับมุมมองนี้",
      basisTitle: "รุ่นข้อมูลและแหล่งที่มา",
      edition: "รุ่น",
      sourceHead: "แหล่งที่มา",
      locatorHead: "ตำแหน่งอ้างอิง",
      coverageHead: "สถานะความครอบคลุม",
      coverageNone: "ไม่ได้รายงาน",
      noSources: "ไม่มีแหล่งที่มาที่ระบุสำหรับมุมมองนี้",
      empty: "ไม่มีแถวตลาดสำหรับยา พื้นที่ และวันที่หลักฐานนี้ จึงไม่มีการประมาณค่า",
      statusUnavailable: "มุมมองนี้ไม่พร้อมใช้งานสำหรับรุ่นข้อมูลนี้ จึงไม่แสดงข้อมูล",
      statusIncompatible: "รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก มุมมองนี้จึงปิดไว้",
      statusPartial: "หลักฐานตลาดพร้อมใช้งานเพียงบางส่วนสำหรับรุ่นข้อมูลนี้",
      noReader: "รุ่นนี้ยังไม่ได้ติดตั้งตัวอ่านข้อมูลตลาด จึงไม่แสดงข้อมูล และไม่มีสิ่งใดที่จะถูกเข้าใจผิดว่าเป็นผลลัพธ์",
      failed: "ไม่สามารถอ่านข้อมูลตลาดได้",
      loading: "กำลังโหลดข้อมูลตลาด",
      scroll: "แผนภูมิ เลื่อนไปด้านข้างได้บนหน้าจอแคบ",
      noRowSource: "ไม่มีแหล่งที่มา",
      packsTitle: "ภาพรวมแพ็กข้อมูล",
      packsMeta: "หนึ่งแถวต่อหนึ่งแพ็กข้อมูล",
      colPack: "แพ็กข้อมูล",
      colMeasureUnit: "ตัวชี้วัดและหน่วย",
      colLatest: "ค่าที่สังเกตล่าสุด",
      colDirection: "ทิศทาง",
      colStatus: "สถานะข้อมูล",
      colSourceState: "สถานะแหล่งข้อมูล",
      dirRise: "สูงขึ้น",
      dirFall: "ลดลง",
      dirFlat: "ทรงตัว",
      pickPack: "แสดงแพ็กนี้",
      obsRows: "ค่าที่สังเกตได้ {n} แถว",
      packSummaryLine: "{t} ({c}), {m}, {u}, {r}, สังเกตล่าสุด {l}",
      nationalNote: "เฉพาะโครงการ Medicaid ของสหรัฐฯ รวมจากรหัสบรรจุภัณฑ์ {n} รหัสที่มีตัวยานี้ รวมยาชื่อสามัญด้วย จำนวนน้อยที่ CMS ปิดบังไว้ไม่ได้นับรวม ยอดจริงจึงอาจสูงกว่านี้ ตัวเลขนี้ไม่ใช่ตลาดสหรัฐฯ ทั้งหมด ไม่ใช่ความต้องการในไทย และไม่ใช่การพยากรณ์",
      nationalMoney: "จำนวนเงินรวมค่าจ่ายยา และยังไม่หักส่วนลดที่ผู้ผลิตคืนให้รัฐ",
      englandNote: "รายการยาที่จ่ายนอกโรงพยาบาลในอังกฤษ รวมจากรหัสตัวยา {n} รหัสของยานี้ ไม่รวมยาที่ให้ในโรงพยาบาล NHSBSA เผยแพร่ตารางนี้เป็นข้อมูลเพื่อการบริหาร ไม่ใช่สถิติทางการ ตัวเลขนี้ไม่ใช่ความต้องการในไทย และไม่ใช่การพยากรณ์",
      englandMoney: "ต้นทุนตัวยาสุทธิคือราคาตามบัญชีก่อนหักส่วนลด และไม่รวมค่าบริการจ่ายยา",
    },
  };
  const t = $derived(S[lang]);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
  const region = (what: string) => (lang === "th" ? `ตาราง: ${what} เลื่อนไปด้านข้างได้` : `Table: ${what}. Scrolls sideways.`);

  // Display names for codes the readers emit. Unknown codes are shown as they arrive.
  const MEASURE: Record<string, { en: string; th: string }> = {
    prescriptions: { en: "Prescriptions", th: "จำนวนใบสั่งยา" },
    reimbursement: { en: "Reimbursement", th: "ยอดเบิกจ่ายคืน" },
    "national-prescriptions": { en: "Medicaid prescriptions, all states", th: "จำนวนใบสั่งยา Medicaid ทุกรัฐ" },
    "national-reimbursement": { en: "Medicaid reimbursement, all states", th: "ยอดเบิกจ่าย Medicaid ทุกรัฐ" },
    "england-items": { en: "Community prescription items", th: "จำนวนรายการยาที่จ่ายนอกโรงพยาบาล" },
    "england-cost": { en: "Community net ingredient cost", th: "ต้นทุนตัวยาสุทธินอกโรงพยาบาล" },
    shortage: { en: "Shortage notices", th: "ประกาศภาวะขาดแคลนยา" },
    awards: { en: "Procurement awards", th: "ผลการจัดซื้อจัดจ้าง" },
    prevalence: { en: "Prevalence", th: "ความชุก" },
  };
  const COUNTRY: Record<string, { en: string; th: string }> = {
    US: { en: "United States", th: "สหรัฐอเมริกา" },
    TH: { en: "Thailand", th: "ไทย" },
    SG: { en: "Singapore", th: "สิงคโปร์" },
    GB: { en: "England", th: "อังกฤษ" },
    ALL: { en: "All territories", th: "ทุกพื้นที่" },
  };
  const CHANNEL: Record<string, { en: string; th: string }> = {
    FFSU: { en: "Medicaid fee-for-service", th: "Medicaid แบบจ่ายตามบริการ" },
    MCOU: { en: "Medicaid managed care", th: "Medicaid แบบบริหารจัดการโดยองค์กร" },
    "FFSU+MCOU": { en: "Medicaid, both payment types", th: "Medicaid รวมการจ่ายทั้งสองแบบ" },
    NHS: { en: "NHS community dispensing", th: "การจ่ายยานอกโรงพยาบาลของ NHS" },
    FDA: { en: "FDA shortage listing", th: "รายการขาดแคลนของ FDA" },
    "public-procurement": { en: "Public procurement", th: "การจัดซื้อจัดจ้างภาครัฐ" },
    population: { en: "Population estimate", th: "ค่าประมาณประชากร" },
  };
  const UNIT: Record<string, { en: string; th: string }> = {
    prescriptions: { en: "prescriptions", th: "ใบสั่งยา" },
    items: { en: "items", th: "รายการ" },
    "package notices": { en: "package notices", th: "ประกาศระดับบรรจุภัณฑ์" },
    "% of ages 20 to 79": { en: "% of ages 20 to 79", th: "% ของประชากรอายุ 20 ถึง 79 ปี" },
  };
  const pick = (map: Record<string, { en: string; th: string }>, key: string) => map[key]?.[lang] ?? key;
  const measureName = (m: string) => pick(MEASURE, m);
  const countryName = (c: string) => pick(COUNTRY, c);
  const unitName = (u: string) => pick(UNIT, u);

  const nf = $derived(new Intl.NumberFormat(lang === "th" ? "th-TH-u-nu-latn" : "en-US", { maximumFractionDigits: 2 }));
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const day = (v: string) => formatDay(v, lang);
  const thaiText = (v: string) => /[\u0E00-\u0E7F]/.test(v);

  const QUARTER = /^\d{4}-Q[1-4]$/;
  type StateId = "reported" | "zero" | "suppressed" | "missing" | "after" | "unavailable" | "unknown";
  const stateName = (s: StateId) => ({ reported: t.covReported, zero: t.covZero, suppressed: t.covSuppressed, missing: t.covMissing, after: t.covAfter, unavailable: t.covUnavailable, unknown: t.covUnknown })[s];
  const stateDef = (s: StateId) => ({ reported: t.defReported, zero: t.defZero, suppressed: t.defSuppressed, missing: t.defMissing, after: t.defAfter, unavailable: t.defUnavailable, unknown: "" })[s];

  interface Pt {
    id: string;
    country: string;
    measure: string;
    unit: string;
    channel: string;
    state: string;
    ndc: string;
    period: string;
    value: number | null;
    coverage: string;
    last: string;
    sources: RichSource[];
    row: ProjectedRow;
  }
  function toPt(r: ProjectedRow): Pt {
    return {
      id: r.id,
      country: str(r.country),
      measure: str(r.measure),
      unit: str(r.unit),
      channel: str(r.channel),
      state: str(r.state),
      ndc: str(r.ndc),
      period: str(r.period),
      value: num(r.value),
      coverage: str(r.coverage),
      last: str(r.lastObservation),
      sources: Array.isArray(r.sourceRefs) ? (r.sourceRefs as RichSource[]) : [],
      row: r,
    };
  }
  // Reported values and genuine zero plot. Every other state is a gap and plots nothing.
  function stateOf(p: Pt): StateId {
    switch (p.coverage) {
      case "reported": return p.value === 0 ? "zero" : p.value !== null ? "reported" : "unknown";
      case "suppressed": return "suppressed";
      case "missing-quarter": return "missing";
      case "after-observation": return "after";
      case "unavailable":
      case "source-unavailable": return "unavailable";
      default: return "unknown";
    }
  }
  const plotted = (s: StateId) => s === "reported" || s === "zero";

  const view = $derived(model.status === "ready" ? model.view : null);
  let forecastOpen = $state(false);
  // Thai reference prices are single published values, not a series, so they have their own table.
  const thaiPrices = $derived((view?.rows ?? []).filter((r) => r.kind === "reference-price"));
  const pts = $derived((view?.rows ?? []).filter((r) => r.kind === undefined || r.kind === "market-point").map(toPt));
  const isAward = (p: Pt) => p.measure === "awards";
  // A series needs at least two periods before a trend is drawn. A lone quarter is shown as a single observation.
  const periodsByMeasure = $derived.by(() => {
    const m = new Map<string, Set<string>>();
    for (const p of pts) if (!isAward(p) && QUARTER.test(p.period)) m.set(JSON.stringify([p.country, p.measure, p.unit]), (m.get(JSON.stringify([p.country, p.measure, p.unit])) ?? new Set()).add(p.period));
    return m;
  });
  const trendable = (p: Pt) => QUARTER.test(p.period) && (periodsByMeasure.get(JSON.stringify([p.country, p.measure, p.unit]))?.size ?? 0) > 1;
  const quarterly = $derived(pts.filter((p) => !isAward(p) && trendable(p)));
  const singles = $derived(pts.filter((p) => !isAward(p) && !trendable(p)));
  const awardRows = $derived(pts.filter(isAward));

  interface Series { key: string; label: string; short: string; channel: string; pts: Pt[]; idx: number }
  interface Panel { key: string; country: string; measure: string; unit: string; series: Series[]; periods: string[] }
  const panels = $derived.by<Panel[]>(() => {
    const map = new Map<string, Panel>();
    for (const p of quarterly) {
      const pk = JSON.stringify([p.country, p.measure, p.unit]);
      let panel = map.get(pk);
      if (!panel) map.set(pk, (panel = { key: pk, country: p.country, measure: p.measure, unit: p.unit, series: [], periods: [] }));
      const sk = JSON.stringify([p.channel, p.state, p.ndc]);
      let s = panel.series.find((x) => x.key === sk);
      if (!s) {
        const label = [p.channel, p.state, p.ndc ? `NDC ${p.ndc}` : ""].filter(Boolean).join(", ");
        panel.series.push((s = { key: sk, label: label || p.measure, short: p.channel || label, channel: p.channel, pts: [], idx: panel.series.length }));
      }
      s.pts.push(p);
      if (!panel.periods.includes(p.period)) panel.periods.push(p.period);
    }
    const out = [...map.values()];
    for (const panel of out) {
      panel.periods.sort();
      for (const s of panel.series) s.pts.sort((a, b) => (a.period < b.period ? -1 : a.period > b.period ? 1 : 0));
    }
    return out;
  });

  // ---- M2: packs at a glance, then one pack at a time ----
  // Stable, URL-safe id per pack (one quarterly panel). Used for the tab, the tabpanel and ?pack=.
  const packId = (p: Panel) => `${p.country}-${p.measure}`.replace(/[^A-Za-z0-9_-]/g, "_");
  const packIds = $derived(panels.map(packId));

  /** Read the selected pack from the hash query (?pack=...) so reload and deep links keep it. */
  function packFromUrl(): string {
    const query = location.hash.split("?")[1] ?? "";
    return (new URLSearchParams(query).get("pack") ?? "").replace(/[^A-Za-z0-9_-]/g, "");
  }
  /** Keep the selection in the URL without adding a history entry, so O3 and O4 history state survives. */
  function setPackUrl(id: string): void {
    const [path, query = ""] = location.hash.replace(/^#/, "").split("?");
    const params = new URLSearchParams(query);
    if (id) params.set("pack", id);
    else params.delete("pack");
    const qs = params.toString();
    history.replaceState(history.state, "", `#${path}${qs ? `?${qs}` : ""}`);
  }
  let currentPack = $state(packFromUrl());
  // The default is the first pack. No dossier to pack mapping exists in the readers, so nothing else is guessed.
  const selectedId = $derived(packIds.includes(currentPack) ? currentPack : (packIds[0] ?? ""));
  let tabEls: (HTMLButtonElement | undefined)[] = $state([]);
  function selectPack(id: string, focusIndex = -1): void {
    currentPack = id;
    setPackUrl(id);
    if (focusIndex >= 0) tabEls[focusIndex]?.focus();
  }
  /** Roving tabindex keys: the arrow keys and Home and End move focus, Enter or Space (or a click) selects. */
  function onTabKey(event: KeyboardEvent): void {
    const focused = tabEls.indexOf(document.activeElement as HTMLButtonElement);
    const i = focused < 0 ? packIds.indexOf(selectedId) : focused;
    let next = -1;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (i + 1) % packIds.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (i - 1 + packIds.length) % packIds.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = packIds.length - 1;
    else return; // Enter and Space activate the focused button natively.
    event.preventDefault();
    tabEls[next]?.focus();
  }

  // Print shows every pack in full: beforeprint and afterprint flip a flag that lifts the hidden
  // attribute and opens every disclosure. A matchMedia("print") listener covers emulated print media
  // in tests. M3: the observed values, how to read and basis disclosures bind open to this flag too,
  // so print shows their content and afterwards they restore to their default closed state.
  let printing = $state(false);
  $effect(() => {
    const on = () => { printing = true; };
    const off = () => { printing = false; };
    const mqChange = (e: MediaQueryListEvent) => { printing = e.matches; };
    window.addEventListener("beforeprint", on);
    window.addEventListener("afterprint", off);
    const mq = typeof matchMedia === "function" ? matchMedia("print") : null;
    mq?.addEventListener("change", mqChange);
    return () => {
      window.removeEventListener("beforeprint", on);
      window.removeEventListener("afterprint", off);
      mq?.removeEventListener("change", mqChange);
    };
  });

  // Direction word rule (M2 item 5): the word compares the first and the last observed value in the
  // displayed window of the pack, from the existing plotted series only. "flat" when the change is
  // under 1 percent. No new metric is computed or stored; the word is derived at render time.
  type Dir = "rise" | "fall" | "flat";
  function direction(p: Panel): Dir | null {
    const obs = p.series
      .flatMap((s) => s.pts.filter((x) => plotted(stateOf(x)) && x.value !== null).map((x) => ({ period: x.period, v: x.value as number })))
      .sort((a, b) => (a.period < b.period ? -1 : a.period > b.period ? 1 : 0));
    if (obs.length < 2) return null;
    const first = obs[0].v;
    const last = obs[obs.length - 1].v;
    if (first === 0) return last === 0 ? "flat" : "rise";
    const change = (last - first) / Math.abs(first);
    if (Math.abs(change) < 0.01) return "flat";
    return change > 0 ? "rise" : "fall";
  }
  /** The latest observed value of the pack: the newest plotted value in the displayed window. */
  function latestObs(p: Panel): Pt | null {
    for (let i = p.periods.length - 1; i >= 0; i--) {
      for (const s of p.series) {
        const x = s.pts.find((q) => q.period === p.periods[i]);
        if (x && plotted(stateOf(x)) && x.value !== null) return x;
      }
    }
    return null;
  }
  // Data status in words for the overview row: reported when every displayed period plots, the one
  // gap state when only a single kind of gap exists, otherwise the partial availability wording.
  function statusWord(p: Panel): string {
    const states = new Set<StateId>();
    for (const s of p.series) for (const x of s.pts) states.add(stateOf(x));
    const gaps = [...states].filter((s) => !plotted(s));
    if (gaps.length === 0) return t.covReported;
    if (gaps.length === 1) return stateName(gaps[0]);
    return t.statusPartial;
  }
  const dirWord = (d: Dir | null) => (d === "rise" ? t.dirRise : d === "fall" ? t.dirFall : d === "flat" ? t.dirFlat : t.notStated);

  /** Number of rows the pack's series carry, shown in the observed values disclosure summary. */
  const rowCount = (p: Panel) => p.series.reduce((a, s) => a + s.pts.length, 0);

  // M3: the compact "What the evidence covers" table. One row per plotted group (territory, measure,
  // unit, channel) with its period range and a source status word taken from the existing plotted
  // states only: a group that carries a genuine zero reports zero, otherwise it reports values.
  const coverageRows = $derived.by(() => {
    const map = new Map<string, { country: string; measure: string; unit: string; channel: string; periods: string[]; zero: boolean }>();
    for (const p of pts.filter((point) => plotted(stateOf(point)))) {
      const key = JSON.stringify([p.country, p.measure, p.unit, p.channel]);
      let g = map.get(key);
      if (!g) map.set(key, (g = { country: p.country, measure: p.measure, unit: p.unit, channel: p.channel, periods: [], zero: false }));
      if (!g.periods.includes(p.period)) g.periods.push(p.period);
      if (stateOf(p) === "zero") g.zero = true;
    }
    return [...map.values()].map((g) => ({ ...g, periods: g.periods.sort() }));
  });

  // Chart geometry. Only positions are computed here: every number plotted is a value the reader sent.
  const LEFT = 108, RIGHT = 24, TOP = 46, PLOT_H = 170, AXIS_H = 30, LANE_H = 28, MIN_W = 560;
  function niceMax(m: number): number {
    if (m <= 0) return 1;
    const e = Math.pow(10, Math.floor(Math.log10(m)));
    const f = m / e;
    const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => f <= x + 1e-9) ?? 10;
    return step * e;
  }
  function geometry(p: Panel, avail: number) {
    const n = p.periods.length;
    const colW = Math.max(72, Math.floor((Math.max(MIN_W, avail) - LEFT - RIGHT) / Math.max(n, 1)));
    const width = LEFT + RIGHT + colW * n;
    const values = p.series.flatMap((s) => s.pts.filter((x) => plotted(stateOf(x)) && x.value !== null).map((x) => x.value as number));
    const top = niceMax(values.length ? Math.max(...values) : 0);
    const ticks = [0, 1, 2, 3, 4].map((i) => (top * i) / 4);
    // Labels of 10 million or more do not fit one column, so the whole panel is labelled in millions.
    const millions = values.length > 0 && Math.max(...values) >= 1e7;
    const xOf = (period: string) => LEFT + colW * (p.periods.indexOf(period) + 0.5);
    const yOf = (v: number) => TOP + PLOT_H * (1 - v / top);
    const series = p.series.map((s) => {
      const byPeriod = new Map(s.pts.map((x) => [x.period, x]));
      const cells = p.periods.map((period, i) => {
        const pt = byPeriod.get(period) ?? null;
        const st: StateId | null = pt ? stateOf(pt) : null;
        return { period, i, pt, st, cx: xOf(period), cy: pt && st && plotted(st) && pt.value !== null ? yOf(pt.value) : null };
      });
      const segments: string[] = [];
      let run: { cx: number; cy: number }[] = [];
      const flush = () => {
        if (run.length > 1) segments.push(run.map((c, j) => `${j ? "L" : "M"}${c.cx} ${c.cy}`).join(" "));
        run = [];
      };
      for (const c of cells) {
        if (c.cy !== null) run.push({ cx: c.cx, cy: c.cy });
        else flush();
      }
      flush();
      return { s, cells, segments };
    });
    const lasts = [...new Set(p.series.flatMap((s) => s.pts.map((x) => x.last)).filter(Boolean))];
    const lastObs = lasts.length === 1 ? lasts[0] : "";
    const afterIdx = lastObs ? p.periods.findIndex((x) => x > lastObs) : -1;
    const height = TOP + PLOT_H + AXIS_H + p.series.length * LANE_H + 8;
    const used = [...new Set(series.flatMap((x) => x.cells.map((c) => c.st).filter((v): v is StateId => v !== null)))];
    return { colW, width, height, top, ticks, millions, yOf, series, lastObs, afterX: afterIdx >= 0 ? LEFT + colW * afterIdx : null, used };
  }
  const ORDER: StateId[] = ["reported", "zero", "suppressed", "missing", "after", "unavailable", "unknown"];

  /** Significant digits keep a small value in millions from being shown as zero. */
  const plotLabel = (v: number, millions: boolean) =>
    millions ? (v / 1e6).toLocaleString("en-US", { maximumSignificantDigits: 4 }) : nf.format(v);
  const valueText = (p: Pt) => {
    const st = stateOf(p);
    return plotted(st) && p.value !== null ? `${nf.format(p.value)} ${unitName(p.unit)}` : t.noValue;
  };
  const chartLabel = (p: Panel) => {
    const parts = p.series.map((s) => `${s.label}: ${s.pts.map((x) => `${x.period} ${plotted(stateOf(x)) && x.value !== null ? nf.format(x.value) : stateName(stateOf(x))}`).join(", ")}`);
    return `${fill(t.chartLabel, { measure: measureName(p.measure), unit: unitName(p.unit), territory: countryName(p.country) })} ${parts.join(". ")}.`;
  };
  const coverageList = (s: Series) =>
    ORDER.map((st) => ({ st, periods: s.pts.filter((x) => stateOf(x) === st).map((x) => x.period) })).filter((x) => x.periods.length);
  const channelText = (c: string) => (c ? (CHANNEL[c] ? `${c}, ${CHANNEL[c][lang]}` : c) : "");
  const periodRange = (p: Panel) => fill(t.range, { a: p.periods[0], b: p.periods[p.periods.length - 1] });

  // Source drawer. Every row carries its own source references, and the drawer lists them with locator and rights.
  let drawer = $state<{ heading: string; entries: DrawerEntry[]; trigger: HTMLElement | null } | null>(null);
  function dedupe(list: RichSource[]): RichSource[] {
    const seen = new Set<string>();
    return list.filter((s) => {
      const k = JSON.stringify([s.sourceId, s.edition, s.sha256, s.locator]);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  function openSource(event: Event, heading: string, entries: DrawerEntry[]) {
    drawer = { heading, entries, trigger: event.currentTarget as HTMLElement };
  }
  const rowEntry = (p: Pt, label: string): DrawerEntry[] => [{ label, sources: dedupe(p.sources) }];

  // Awards
  interface Award {
    p: Pt;
    fiscalYear: number | null;
    project: string;
    contract: string;
    lot: string;
    date: string;
    original: string;
    ingredientCount: number | null;
    allocation: string;
    value: number | null;
    tenderValue: number | null;
    currency: string;
    quantity: number | null;
    pack: string;
    itemPrice: string;
    duplicates: number;
  }
  const awards = $derived<Award[]>(awardRows.map((p) => {
    const r = p.row;
    return {
      p,
      fiscalYear: num(r.fiscalYear),
      project: str(r.project),
      contract: str(r.contract),
      lot: str(r.lot),
      date: str(r.date) || p.period,
      original: str(r.original),
      ingredientCount: num(r.ingredientCount),
      allocation: str(r.allocation),
      value: p.value,
      tenderValue: num(r.tenderValue),
      currency: str(r.currency) || p.unit,
      quantity: num(r.quantity),
      pack: str(r.pack),
      itemPrice: str(r.itemPrice),
      duplicates: num(r.duplicateCount) ?? 0,
    };
  }));

  // Facts at the top: lists of values the rows carry, with no counts or totals.
  const territories = $derived([...new Set(pts.map((p) => p.country).filter(Boolean))]);
  const measureLast = $derived.by(() => {
    const map = new Map<string, string>();
    for (const p of pts) if (p.last && !map.has(p.measure)) map.set(p.measure, p.last);
    return [...map];
  });
  const measuresPresent = $derived([...new Set(pts.map((p) => p.measure).filter(Boolean))]);
  const observedGroups = $derived.by(() => {
    const groups = new Map<string, { country: string; measure: string; unit: string; channel: string; periods: string[] }>();
    for (const p of pts.filter((point) => plotted(stateOf(point)))) {
      const key = JSON.stringify([p.country, p.measure, p.unit, p.channel]);
      let group = groups.get(key);
      if (!group) groups.set(key, (group = { country: p.country, measure: p.measure, unit: p.unit, channel: p.channel, periods: [] }));
      if (p.period && !group.periods.includes(p.period)) group.periods.push(p.period);
    }
    return [...groups.values()].map((group) => ({ ...group, periods: group.periods.sort() }));
  });
  const synthetic = $derived((view?.sources ?? []).some((s) => s.synthetic) || pts.some((p) => p.sources.some((s) => s.synthetic)));

  $effect(() => {
    document.title = `${t.title} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });
  // One measured width per pack, so a hidden pack never reports a zero width over the visible one.
  let widths = $state<Record<string, number>>({});
  const uid = "g3b-m";
</script>

<PageHeader title={t.title}>
  {#snippet pretitle()}
    {#if drugId}
      <nav class="crumb" aria-label={tr("crumbLabel")}>
        <a href="#/">{tr("navDossiers")}</a><span aria-hidden="true">/</span><span>{tr("railCase")}</span>
      </nav>
    {:else}
      <p>{tr("railMarketPatents")}</p>
    {/if}
  {/snippet}
</PageHeader>
<p class="lede mt">{t.lede}</p>
{#if drugId}<p class="chips"><span class="chip" lang="en">{drugName(drugId)}</span>
    <span class="chip" class:chip-gap={synthetic}>{synthetic ? t.fixtureChip : t.scopedChip}</span></p>
  <p class="small mt"><a href={drugHash(drugId, "overview", target)} onclick={(e) => returnToOverview(e, drugId)}>{t.back}</a></p>{/if}

{#if model.status === "ready" && view}<CoverageChips sources={allSources(view as never)} {lang} />{/if}


{#if model.status === "loading"}
  <div class="state" role="status"><h2>{t.loading}</h2></div>
{:else if model.status === "unavailable"}
  <div class="state" role="alert" data-testid="market-unavailable">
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
    <!-- Hidden defs, shared by every chart and key swatch. -->
    <svg class="defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="{uid}-amber" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="pa-bg" /><line x1="0" y1="0" x2="0" y2="6" class="pa-ln" stroke-width="2" /></pattern>
        <pattern id="{uid}-grey" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="6" height="6" class="pg-bg" /><line x1="0" y1="0" x2="0" y2="6" class="pg-ln" stroke-width="1.5" /></pattern>
        <pattern id="{uid}-dots" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" class="pg-bg" /><circle cx="2.5" cy="2.5" r="1" class="pd-dot" /></pattern>
      </defs>
    </svg>

    {#if thaiPrices.length}
      <ThaiPrices rows={thaiPrices} {lang} onsource={(event, label, sources) => openSource(event, label, [{ label, sources }])} />
    {/if}
    {#if pts.length === 0}
      {#if thaiPrices.length === 0}<p class="empty panel mt" data-testid="market-empty">{t.empty}</p>{/if}
    {:else}
      <!-- M3: a compact ruled table (measure, jurisdiction, period, unit, source status) stays visible;
           every explanatory paragraph moved into the "How to read this evidence" disclosure. -->
      <section class="panel answer" aria-labelledby="mk-ans-h">
        <div class="panel-head"><h2 id="mk-ans-h">{t.answerTitle}</h2><span class="panel-meta">{t.answerMeta}</span></div>
        <div class="panel-body">
          {#if view}<p class="small">{t.factEdition}: <span lang="en">{view.edition.id}</span>, {t.asOf} {day(view.edition.asOf)}</p>{/if}
          {#if coverageRows.length}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <div class="twrap" tabindex="0" role="region" aria-label={region(t.answerTitle)}>
              <table class="rows packtable" data-testid="market-coverage">
                <caption class="sr-only">{t.answerTitle}</caption>
                <thead><tr>
                  <th scope="col">{t.measure}</th><th scope="col">{t.territory}</th><th scope="col">{t.period}</th><th scope="col">{t.unit}</th><th scope="col">{t.colSourceState}</th>
                </tr></thead>
                <tbody>
                  {#each coverageRows as g (JSON.stringify([g.country, g.measure, g.unit, g.channel]))}
                    <tr>
                      <td>{measureName(g.measure)}</td>
                      <td>{countryName(g.country)}</td>
                      <td lang="en">{g.periods.length > 1 ? fill(t.range, { a: g.periods[0], b: g.periods[g.periods.length - 1] }) : g.periods[0]}</td>
                      <td>{unitName(g.unit)}</td>
                      <td>{g.zero ? t.covZero : t.covReported}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {:else}
            <dl class="facts mt">
              <div class="row"><dt>{t.factTerritory}</dt><dd class="plain">{territories.map(countryName).join(", ")}</dd><dd class="who"></dd></div>
              <div class="row"><dt>{t.factMeasures}</dt><dd class="plain">{measuresPresent.map(measureName).join(", ")}</dd><dd class="who"></dd></div>
              <div class="row"><dt>{t.factLast}</dt>
                <dd class="plain"><ul class="plainlist">{#each measureLast as [m, l] (m)}<li>{measureName(m)}: <span lang="en">{l}</span></li>{/each}</ul></dd><dd class="who"></dd></div>
            </dl>
          {/if}
          <details class="more" open={printing}>
            <summary>{t.howToReadTitle}</summary>
            <p>{t.answerSentence}</p>
            {#if observedGroups.length}
              <h3>{t.observedSummary}</h3>
              <ul class="observed-summary">{#each observedGroups as group (JSON.stringify([group.country, group.measure, group.unit, group.channel]))}
                <li>{countryName(group.country)}, {measureName(group.measure)}, {unitName(group.unit)}, {CHANNEL[group.channel]?.[lang] ?? group.channel}, {group.periods.length ? group.periods.join(", ") : t.notStated}</li>
              {/each}</ul>
            {/if}
            {#if !territories.includes("TH") && thaiPrices.length === 0}<p>{t.thaiAbsent}</p>{/if}
            <dl class="facts mt">
              <div class="row"><dt>{t.factTerritory}</dt><dd class="plain">{territories.map(countryName).join(", ")}</dd><dd class="who"></dd></div>
              <div class="row"><dt>{t.factMeasures}</dt><dd class="plain">{measuresPresent.map(measureName).join(", ")}</dd><dd class="who"></dd></div>
              <div class="row"><dt>{t.factLast}</dt>
                <dd class="plain"><ul class="plainlist">{#each measureLast as [m, l] (m)}<li>{measureName(m)}: <span lang="en">{l}</span></li>{/each}</ul></dd><dd class="who"></dd></div>
              {#if view}<div class="row"><dt>{t.factEdition}</dt><dd class="plain"><span lang="en">{view.edition.id}</span>, {t.asOf} {day(view.edition.asOf)}</dd><dd class="who"></dd></div>{/if}
            </dl>
            <p class="sep mt"><svg class="icon" aria-hidden="true"><use href="#i-lock" /></svg><span><b>{t.separateTitle}.</b> {t.separateBody}</span></p>
          </details>
        </div>
      </section>

      <!-- M2: packs at a glance. One ruled row per pack; the pack name is a button that selects that pack. -->
      {#if panels.length}
        <section class="panel mt5" aria-labelledby="mk-packs-h">
          <div class="panel-head"><h2 id="mk-packs-h">{t.packsTitle}</h2><span class="panel-meta">{t.packsMeta}</span></div>
          <div class="panel-body">
            <div class="twrap">
              <table class="rows packtable" data-testid="market-packs-table">
                <caption class="sr-only">{t.packsTitle}</caption>
                <thead><tr>
                  <th scope="col">{t.colPack}</th><th scope="col">{t.colMeasureUnit}</th><th scope="col" class="c-num">{t.colLatest}</th><th scope="col">{t.colDirection}</th><th scope="col">{t.colStatus}</th>
                </tr></thead>
                <tbody>
                  {#each panels as p, i (p.key)}
                    {@const pid = packId(p)}
                    <tr>
                      <td><button type="button" class="packbtn" title={t.pickPack} onclick={() => selectPack(pid, i)} data-testid="market-pack-jump" data-measure={p.measure}>{measureName(p.measure)}, {countryName(p.country)}</button></td>
                      <td>{measureName(p.measure)}, {unitName(p.unit)}</td>
                      <td class="c-num">{latestObs(p) ? `${nf.format(latestObs(p)!.value as number)} ${unitName(latestObs(p)!.unit)}` : t.noValue}</td>
                      <td>{dirWord(direction(p))}</td>
                      <td>{statusWord(p)}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      {/if}

      <!-- M2: one pack at a time. A WAI-ARIA tablist selects the pack; the other sections stay in the
           document, hidden with the hidden attribute, so their test ids stay reachable for tests and print. -->
      {#if panels.length}
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions a11y_interactive_supports_focus -->
        <div class="tabs" role="tablist" tabindex="-1" aria-label={t.packsTitle} data-testid="market-pack-tabs" onkeydown={onTabKey}>
          {#each panels as p, i (p.key)}
            {@const pid = packId(p)}
            <button type="button" role="tab" id="{uid}-tab-{i}" class="tab" aria-selected={selectedId === pid} aria-controls="{uid}-{i}-panel" tabindex={selectedId === pid ? 0 : -1} bind:this={tabEls[i]} onclick={() => selectPack(pid)} data-testid="market-pack-tab" data-measure={p.measure}>
              {measureName(p.measure)}, {countryName(p.country)}
            </button>
          {/each}
        </div>
      {/if}

      {#each panels as p (p.key)}
        {@const uidp = `${uid}-${panels.indexOf(p)}`}
        {@const g = geometry(p, widths[uidp] ?? 0)}
        <!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
        <section class="panel mt5" role="tabpanel" id="{uidp}-panel" aria-labelledby="{uid}-tab-{panels.indexOf(p)}" data-testid="market-panel" data-measure={p.measure} hidden={!printing && selectedId !== packId(p)}>
          <div class="panel-head">
            <h2 id="{uidp}-h">{measureName(p.measure)}, {countryName(p.country)}</h2>
            <span class="panel-meta">{t.quarterlyTitle}</span>
          </div>
          <div class="panel-body">
            <!-- M3: one line summary instead of the metadata list. The full metadata moved into the
                 observed values disclosure below the chart. -->
            <p class="small packline">{fill(t.packSummaryLine, { t: countryName(p.country), c: p.country, m: measureName(p.measure), u: unitName(p.unit), r: periodRange(p), l: g.lastObs || "-" })}</p>
            {#if p.measure.startsWith("national-")}
              <p class="small mt" data-testid="market-national-note">{fill(t.nationalNote, { n: nf.format(num(p.series[0]?.pts[0]?.row.packages) ?? 0) })}{#if p.measure === "national-reimbursement"}{" "}{t.nationalMoney}{/if}</p>
            {:else if p.measure.startsWith("england-")}
              <p class="small mt" data-testid="market-england-note">{fill(t.englandNote, { n: nf.format(num(p.series[0]?.pts[0]?.row.substances) ?? 0) })}{#if p.measure === "england-cost"}{" "}{t.englandMoney}{/if}</p>
            {/if}

            <ul class="keyrow" aria-label={t.keyTitle}>
              {#each ORDER.filter((s) => g.used.includes(s)) as st (st)}
                <li>{@render swatch(st)}<span><b>{stateName(st)}</b>{#if stateDef(st)}<span class="small block">{stateDef(st)}</span>{/if}</span></li>
              {/each}
            </ul>

            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <div class="chartwrap" bind:clientWidth={widths[uidp]} role="region" aria-label={t.scroll} tabindex="0">
              <svg width={g.width} height={g.height} viewBox="0 0 {g.width} {g.height}" role="img" aria-label={chartLabel(p)} class="chart">
                <text x="0" y="12" class="axt">{fill(g.millions ? t.axisMillions : t.axisUnit, { u: unitName(p.unit) })}</text>
                {#each g.ticks as tv (tv)}
                  <line x1={LEFT} x2={g.width - RIGHT} y1={g.yOf(tv)} y2={g.yOf(tv)} class={tv === 0 ? "base" : "grid"} />
                  <text x={LEFT - 8} y={g.yOf(tv) + 4} text-anchor="end" class="axt">{plotLabel(tv, g.millions)}</text>
                {/each}
                {#if g.afterX !== null}
                  <rect x={g.afterX} y={TOP} width={g.width - RIGHT - g.afterX} height={PLOT_H} fill="url(#{uid}-grey)" opacity=".55" />
                  <line x1={g.afterX} x2={g.afterX} y1={TOP - 6} y2={TOP + PLOT_H} class="lastline" />
                  <text x={g.afterX - 6} y={TOP - 24} text-anchor="end" class="axt strong">{fill(t.lastObsLine, { p: g.lastObs })}</text>
                {/if}
                {#each p.periods as period, i (period)}
                  <text x={LEFT + g.colW * (i + 0.5)} y={TOP + PLOT_H + 20} text-anchor="middle" class="axt">{period}</text>
                {/each}
                {#each g.series as { s, cells, segments } (s.key)}
                  {#each segments as d, k (k)}<path {d} class={s.idx === 0 ? "ln ln0" : s.idx === 1 ? "ln ln1" : "ln ln2"} />{/each}
                  {#each cells as c (c.period)}
                    {#if c.cy !== null && c.pt}
                      {#if c.st === "zero"}
                        <circle cx={c.cx} cy={c.cy} r="6" class="mk zero" />
                      {:else if s.idx === 0}
                        <circle cx={c.cx} cy={c.cy} r="5" class="mk m0" />
                      {:else}
                        <rect x={c.cx - 5} y={c.cy - 5} width="10" height="10" transform="rotate(45 {c.cx} {c.cy})" class="mk m1" />
                      {/if}
                      <text x={c.cx} y={c.cy - 11} text-anchor="middle" class="vl">{plotLabel(c.pt.value ?? 0, g.millions)}</text>
                    {/if}
                  {/each}
                {/each}
                {#each g.series as { s, cells }, li (s.key)}
                  {@const ly = TOP + PLOT_H + AXIS_H + li * LANE_H}
                  <text x={LEFT - 8} y={ly + 17} text-anchor="end" class="axt"><title>{s.label}</title>{s.short.length > 12 ? `${s.short.slice(0, 11)}…` : s.short}</text>
                  {#each cells as c (c.period)}
                    {@const cw = g.colW - 8}
                    {@const cx0 = LEFT + g.colW * c.i + 4}
                    {#if c.st === "suppressed"}
                      <rect x={cx0} y={ly + 2} width={cw} height={LANE_H - 6} fill="url(#{uid}-amber)" class="lc amber"><title>{c.period}: {t.covSuppressed}</title></rect>
                      <text x={cx0 + cw / 2} y={ly + 17} text-anchor="middle" class="gl amber">S</text>
                    {:else if c.st === "missing"}
                      <rect x={cx0} y={ly + 2} width={cw} height={LANE_H - 6} class="lc missing"><title>{c.period}: {t.covMissing}</title></rect>
                      <text x={cx0 + cw / 2} y={ly + 17} text-anchor="middle" class="gl amber">?</text>
                    {:else if c.st === "after"}
                      <rect x={cx0} y={ly + 2} width={cw} height={LANE_H - 6} fill="url(#{uid}-grey)" class="lc grey"><title>{c.period}: {t.covAfter}</title></rect>
                      <text x={cx0 + cw / 2} y={ly + 17} text-anchor="middle" class="gl">&rsaquo;</text>
                    {:else if c.st === "unavailable"}
                      <rect x={cx0} y={ly + 2} width={cw} height={LANE_H - 6} fill="url(#{uid}-dots)" class="lc grey"><title>{c.period}: {t.covUnavailable}</title></rect>
                      <text x={cx0 + cw / 2} y={ly + 17} text-anchor="middle" class="gl">&times;</text>
                    {:else if c.st === "reported"}
                      <circle cx={cx0 + cw / 2} cy={ly + 13} r="4" class="mk m0"><title>{c.period}: {t.covReported}</title></circle>
                    {:else if c.st === "zero"}
                      <circle cx={cx0 + cw / 2} cy={ly + 13} r="5" class="mk zero"><title>{c.period}: {t.covZero}</title></circle>
                    {:else if c.st === "unknown"}
                      <rect x={cx0} y={ly + 2} width={cw} height={LANE_H - 6} class="lc missing"><title>{c.period}: {t.covUnknown}</title></rect>
                      <text x={cx0 + cw / 2} y={ly + 17} text-anchor="middle" class="gl amber">?</text>
                    {/if}
                  {/each}
                {/each}
              </svg>
            </div>
            <p class="small">{t.keyNote}</p>

            <!-- M3: the observed table is in a closed disclosure that names its row count. It keeps the
                 labelled focusable scroll wrapper, and it opens for print with the printing flag. -->
            <details class="more" open={printing}>
              <summary>{fill(t.obsRows, { n: rowCount(p) })}</summary>
              <dl class="meta2">
                <div><dt>{t.territory}</dt><dd>{countryName(p.country)} (<span lang="en">{p.country}</span>)</dd></div>
                <div><dt>{t.measure}</dt><dd>{measureName(p.measure)}</dd></div>
                <div><dt>{t.unit}</dt><dd>{unitName(p.unit)}</dd></div>
                <div><dt>{t.channel}</dt><dd><ul class="plainlist">{#each p.series as s (s.key)}<li><span lang="en">{s.label}</span>{#if CHANNEL[s.channel]}: {CHANNEL[s.channel][lang]}{/if}</li>{/each}</ul></dd></div>
                <div><dt>{t.period}</dt><dd lang="en">{periodRange(p)}</dd></div>
                <div><dt>{t.lastObs}</dt><dd lang="en">{g.lastObs || "-"}</dd></div>
              </dl>
              <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
              <div class="twrap" tabindex="0" role="region" aria-label={region(`${measureName(p.measure)}, ${countryName(p.country)}, ${unitName(p.unit)}`)}>
                <table class="rows" data-testid="market-table">
                  <caption class="sr-only">{measureName(p.measure)}, {countryName(p.country)}, {unitName(p.unit)}</caption>
                  <thead><tr>
                    <th scope="col">{t.series}</th><th scope="col">{t.period}</th><th scope="col" class="c-num">{t.value}</th><th scope="col">{t.state}</th><th scope="col">{t.lastObs}</th><th scope="col">{t.source}</th>
                  </tr></thead>
                  <tbody>
                    {#each p.series as s (s.key)}
                      {#each s.pts as x (x.id)}
                        {@const st = stateOf(x)}
                        <tr data-state={st}>
                          <td data-label={t.series} lang="en">{s.label}</td>
                          <td data-label={t.period} lang="en">{x.period}</td>
                          <td data-label={t.value} class="c-num"><b>{valueText(x)}</b></td>
                          <td data-label={t.state}>{@render stateTag(st)}</td>
                          <td data-label={t.lastObs} lang="en">{x.last || "-"}</td>
                          <td data-label={t.source}>
                            {#if x.sources.length}
                              <button type="button" class="cite" aria-label={fill(t.sourceFor, { what: `${s.label} ${x.period}` })} onclick={(e) => openSource(e, `${measureName(p.measure)}, ${s.label}, ${x.period}`, rowEntry(x, x.period))}>{t.source}</button>
                            {:else}<span class="small">{t.noRowSource}</span>{/if}
                          </td>
                        </tr>
                      {/each}
                    {/each}
                  </tbody>
                </table>
              </div>
              <h3 class="cov">{t.coverage}</h3>
              <ul class="covlist">
                {#each p.series as s (s.key)}
                  <li><b lang="en">{s.label}</b>
                    <ul class="plainlist">{#each coverageList(s) as c (c.st)}<li>{stateName(c.st)}: <span lang="en">{c.periods.join(", ")}</span></li>{/each}</ul>
                  </li>
                {/each}
              </ul>
              <p class="mt"><button type="button" class="btn btn-2 btn-sm" onclick={(e) => openSource(e, `${measureName(p.measure)}, ${countryName(p.country)}`, p.series.map((s) => ({ label: s.label, sources: dedupe(s.pts.flatMap((x) => x.sources)) })))}>{t.seriesSources}</button></p>
            </details>
          </div>
        </section>
      {/each}

      {#if singles.length}
        <section class="panel mt5" aria-labelledby="mk-single-h">
          <div class="panel-head"><h2 id="mk-single-h">{t.singlesTitle}</h2><span class="panel-meta">{t.singlesMeta}</span></div>
          <div class="panel-body">
            <dl class="facts" data-testid="market-singles">
              {#each singles as x (x.id)}
                {@const st = stateOf(x)}
                <div class="row">
                  <dt>{measureName(x.measure)}
                    <small>{countryName(x.country)}, {CHANNEL[x.channel]?.[lang] ?? x.channel}, <span lang="en">{x.period}</span></small>
                  </dt>
                  <dd>{valueText(x)}<small>{t.lastObs}: <span lang="en">{x.last || "-"}</span></small></dd>
                  <dd class="who">{@render stateTag(st)}
                    {#if x.sources.length}<button type="button" class="cite" aria-label={fill(t.sourceFor, { what: `${measureName(x.measure)} ${x.period}` })} onclick={(e) => openSource(e, `${measureName(x.measure)}, ${x.period}`, rowEntry(x, x.period))}>{t.source}</button>{/if}
                  </dd>
                </div>
              {/each}
            </dl>
            {#if singles.some((x) => x.measure === "shortage")}<p class="small mt">{t.singlesShortage}</p>{/if}
            {#if singles.some((x) => x.measure === "prevalence")}<p class="small">{t.singlesPrevalence}</p>{/if}
          </div>
        </section>
      {/if}

      {#if awards.length}
        <section class="panel mt5" aria-labelledby="mk-aw-h">
          <div class="panel-head"><h2 id="mk-aw-h">{t.awardsTitle}</h2><span class="panel-meta">{t.awardsMeta}</span></div>
          <div class="panel-body">
            <p class="small">{t.awardsNote}</p>
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <div class="twrap" tabindex="0" role="region" aria-label={region(t.awardsTitle)}>
              <table class="rows" data-testid="market-awards">
                <caption class="sr-only">{t.awardsTitle}</caption>
                <thead><tr>
                  <th scope="col">{t.colAward}</th><th scope="col">{t.colOriginal}</th><th scope="col">{t.colLevel}</th><th scope="col" class="c-num">{t.colAmount}</th><th scope="col">{t.colQty}</th><th scope="col">{t.colPrice}</th><th scope="col">{t.source}</th>
                </tr></thead>
                <tbody>
                  {#each awards as a (a.p.id)}
                    {@const tender = a.allocation === "tender"}
                    <tr data-allocation={a.allocation}>
                      <td data-label={t.colAward}>
                        <b lang="en">{a.project}</b>
                        <span class="small block"><span>{t.contract}</span> <span lang="en">{a.contract}</span>{#if a.lot}, <span>{t.lot}</span> <span lang="en">{a.lot}</span>{/if}</span>
                        <span class="small block">{day(a.date)}</span>
                        {#if a.fiscalYear !== null}<span class="small block">{fill(t.fy, { y: a.fiscalYear })}</span>{/if}
                        {#if a.duplicates > 0}<span class="small block">{fill(a.duplicates > 1 ? t.dupMany : t.dup, { n: a.duplicates })}</span>{/if}
                      </td>
                      <td data-label={t.colOriginal}><span lang={thaiText(a.original) ? "th" : "en"}>{a.original || t.notStated}</span></td>
                      <td data-label={t.colLevel}>
                        {#if tender}
                          <span>{t.levelTender}</span>
                          {#if a.ingredientCount !== null}<span class="small block">{fill(t.tenderCovers, { n: a.ingredientCount })}</span>{/if}
                        {:else}
                          <span>{t.levelItem}</span>
                        {/if}
                      </td>
                      <td data-label={t.colAmount} class="c-num">
                        {#if tender}
                          {#if a.tenderValue !== null}<b>{nf.format(a.tenderValue)} {a.currency}</b>{:else}<b>{t.noValue}</b>{/if}
                          <span class="small block">{t.tenderAmount}</span>
                        {:else}
                          {#if a.value !== null}<b>{nf.format(a.value)} {a.currency}</b>{:else}<b>{t.noValue}</b>{/if}
                          <span class="small block">{t.itemAmount}</span>
                        {/if}
                      </td>
                      <td data-label={t.colQty}>
                        {#if a.quantity !== null || a.pack}
                          {#if a.quantity !== null}<span class="block">{fill(t.qty, { q: nf.format(a.quantity) })}</span>{/if}
                          {#if a.pack}<span class="block">{fill(t.pack, { p: "" })}<span lang="en">{a.pack}</span></span>{/if}
                        {:else}<span class="small">{t.notStated}</span>{/if}
                      </td>
                      <td data-label={t.colPrice}>
                        {#if a.itemPrice && a.pack && a.currency && a.quantity !== null}
                          <b>{fill(t.pricePer, { p: a.itemPrice, c: a.currency, k: a.pack })}</b>
                        {:else}<span class="small">{t.priceNone}</span>{/if}
                      </td>
                      <td data-label={t.source}>
                        {#if a.p.sources.length}
                          <button type="button" class="cite" aria-label={fill(t.sourceFor, { what: `${a.project} ${a.contract}` })} onclick={(e) => openSource(e, `${a.project} ${a.contract}`, rowEntry(a.p, `${a.project} ${a.contract}`))}>{t.source}</button>
                        {:else}<span class="small">{t.noRowSource}</span>{/if}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      {/if}
    {/if}

    <details class="more basis mt" open={printing}>
      <summary>{t.basisTitle}</summary>
      {#if view}
        <p class="small">{t.edition}: <code>{view.edition.id}</code>, {t.asOf} <code>{view.edition.asOf}</code></p>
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
                  <tr><td><SourceCell source={s} /></td><td lang="en">{s.locator}</td><td>{coverageLabel(lang, s as RichSource) || t.coverageNone}</td><td class="hash">{s.sha256}</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      {/if}
    </details>
  {/if}
{/if}

{#if /^FICTIONAL SAMPLE/.test(drugId)}<section class="mt5" aria-labelledby="market-forecast-heading"><h2 id="market-forecast-heading">{t.forecastTitle}</h2><p>{t.forecastNotThai}</p><ForecastPanel {drugId} /></section>
{:else if drugId}
  <!-- No drug in the real pack has an NHS forecast of its own, so the panel stays folded under a title that says so. -->
  <details class="more mt5" data-testid="market-forecast-other" bind:open={forecastOpen}>
    <summary>{t.forecastOther}</summary>
    {#if forecastOpen}<p>{t.forecastNotThai}</p><ForecastPanel {drugId} />{/if}
  </details>
{/if}

{#snippet swatch(st: StateId)}
  <svg class="sw" width="26" height="20" viewBox="0 0 26 20" aria-hidden="true">
    {#if st === "reported"}<circle cx="13" cy="10" r="5" class="mk m0" />
    {:else if st === "zero"}<circle cx="13" cy="10" r="6" class="mk zero" />
    {:else if st === "suppressed"}<rect x="1" y="2" width="24" height="16" fill="url(#{uid}-amber)" class="lc amber" /><text x="13" y="15" text-anchor="middle" class="gl amber">S</text>
    {:else if st === "missing" || st === "unknown"}<rect x="1" y="2" width="24" height="16" class="lc missing" /><text x="13" y="15" text-anchor="middle" class="gl amber">?</text>
    {:else if st === "after"}<rect x="1" y="2" width="24" height="16" fill="url(#{uid}-grey)" class="lc grey" /><text x="13" y="15" text-anchor="middle" class="gl">&rsaquo;</text>
    {:else}<rect x="1" y="2" width="24" height="16" fill="url(#{uid}-dots)" class="lc grey" /><text x="13" y="15" text-anchor="middle" class="gl">&times;</text>{/if}
  </svg>
{/snippet}

{#snippet stateTag(st: StateId)}
  <span>{stateName(st)}</span>
{/snippet}

<SourceDrawer open={drawer !== null} {lang} heading={drawer?.heading ?? ""} entries={drawer?.entries ?? []} trigger={drawer?.trigger ?? null} onclose={() => (drawer = null)} />

<style>
  .twrap { overflow-x: auto; }
  .twrap:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .cite { white-space: nowrap; }
  .block { display: block; }
  .mt5 { margin-top: var(--s5); }
  .defs { position: absolute; width: 0; height: 0; overflow: hidden; }
  .notice { margin-top: var(--s4); display: flex; gap: var(--s2); align-items: flex-start; padding: 8px 12px; border: 1px solid var(--amber-line); background: var(--amber-bg); color: var(--amber); border-radius: var(--r-control); font-weight: 700; font-size: max(16px, var(--t-md)); max-width: 80ch; }
  .answer { margin-top: var(--s5); }
  .sep { display: flex; gap: var(--s2); align-items: flex-start; max-width: 80ch; padding: 8px 12px; border: 1px solid var(--ctl); border-radius: var(--r-control); background: var(--surface); color: var(--ink); font-size: max(16px, var(--t-md)); }
  .meta2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: var(--s3) var(--s4); font-size: max(16px, var(--t-md)); margin-bottom: var(--s4); }
  .meta2 dt { font-size: max(16px, var(--t-md)); font-weight: 600; color: var(--muted); }
  .meta2 dd { color: var(--ink); font-weight: 600; overflow-wrap: anywhere; }
  .keyrow { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: var(--s2) var(--s4); margin-bottom: var(--s3); font-size: max(16px, var(--t-md)); }
  .keyrow li { display: flex; gap: var(--s2); align-items: flex-start; }
  .sw { flex: none; margin-top: 2px; }
  .chartwrap { overflow-x: auto; border: 1px solid var(--line); border-radius: var(--r-control); background: var(--surface); padding: var(--s2) 0; }
  .chartwrap:focus-visible { outline-offset: 0; }
  .chart { display: block; font-family: inherit; }
  .axt { font-size: 16px; fill: var(--muted); font-weight: 600; font-family: inherit; }
  .axt.strong { fill: var(--ink-2); }
  .vl { font-size: 16px; fill: var(--head); font-weight: 700; font-family: inherit; }
  .grid { stroke: var(--line); stroke-width: 1; }
  .base { stroke: var(--ctl); stroke-width: 1.5; }
  .lastline { stroke: var(--ctl); stroke-width: 1.5; stroke-dasharray: 4 3; }
  .ln { fill: none; stroke-width: 2.5; stroke-linejoin: round; }
  .ln0 { stroke: var(--bar); }
  .ln1 { stroke: var(--bar-2); }
  .ln2 { stroke: var(--bar); stroke-dasharray: 6 4; }
  .mk { stroke: var(--bar); stroke-width: 2; }
  .m0 { fill: var(--bar); }
  .m1 { fill: var(--bar-2); stroke: var(--head); }
  .zero { fill: var(--surface); stroke: var(--bar); stroke-width: 2.5; }
  .lc { stroke-width: 1; }
  .lc.amber { stroke: var(--amber-line); }
  .lc.grey { stroke: var(--ctl); }
  .lc.missing { fill: var(--surface); stroke: var(--amber-line); stroke-width: 1.5; stroke-dasharray: 4 3; }
  .gl { font-size: 16px; font-weight: 700; fill: var(--ink-2); font-family: inherit; }
  .gl.amber { fill: var(--amber); }
  .pa-bg { fill: var(--amber-bg); }
  .pa-ln { stroke: var(--amber-line); }
  .pg-bg { fill: var(--neutral-bg); }
  .pg-ln { stroke: var(--ctl); }
  .pd-dot { fill: var(--ctl); }
  .cov { font-size: max(16px, var(--t-md)); color: var(--head); margin-top: var(--s3); }
  .covlist { display: grid; gap: var(--s2); margin-top: var(--s2); font-size: max(16px, var(--t-md)); }
  .plainlist li { padding: 1px 0; overflow-wrap: anywhere; }
  .rows td { min-width: 0; }
  .basis code { font-size: max(16px, var(--t-md)); }

  /* M3: one line summary for the selected pack, at the 16 px floor. */
  .packline { color: var(--ink-2); margin-bottom: var(--s3); overflow-wrap: anywhere; }

  .twrap { max-width: 100%; }
  .twrap table { width: 100%; min-width: 45rem; border-collapse: collapse; font-size: max(16px, var(--t-md)); }
  .twrap th, .twrap td { border: 0; border-bottom: 1px solid var(--line); text-align: left; font-size: max(16px, var(--t-md)); }
  .twrap th.c-num, .twrap td.c-num { text-align: right; font-variant-numeric: tabular-nums; }
  .notice, .sep, .meta2, .meta2 dt, .keyrow, .cov, .covlist, .panel-meta, .small, .facts small { font-size: max(16px, var(--t-md)); }
  .chip { background: none; box-shadow: none; border: 0; color: var(--ink); padding: 0; font-size: max(16px, var(--t-md)); }
  .observed-summary { padding-left: var(--s5); }

  /* M2: packs at a glance. Journal rules, not a grid: a heavier rule at the top and the bottom,
     a rule under the header, hairlines between rows, numbers right aligned with tabular figures.
     M3 reuses the same ruled style for the compact evidence coverage table. */
  .packtable { border-top: 2px solid var(--ctl); border-bottom: 2px solid var(--ctl); min-width: 0; }
  .packtable th { border-bottom: 1px solid var(--ctl); font-weight: 700; color: var(--head); }
  .packtable tbody tr:last-child td { border-bottom: 0; }
  .packbtn { background: none; border: 0; padding: 0; color: var(--link); font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
  .packbtn:hover { text-decoration: none; }
  .packbtn:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }

  /* M2: one pack at a time. The tablist sits over the selected pack's section. */
  .tabs { display: flex; flex-wrap: wrap; gap: var(--s2) var(--s4); margin-top: var(--s5); padding-bottom: var(--s2); border-bottom: 1px solid var(--ctl); }
  .tab { background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: var(--s1) 0; color: var(--ink-2); font: inherit; font-size: max(16px, var(--t-md)); font-weight: 600; cursor: pointer; }
  .tab:hover { color: var(--ink); }
  .tab[aria-selected="true"] { color: var(--ink); border-bottom-color: var(--bar); }
  .tab:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  @media print {
    .tabs { display: none; }
  }
</style>
