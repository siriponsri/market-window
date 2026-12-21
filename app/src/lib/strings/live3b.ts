// Strings for LIVE-3b (Thai MOPH median drug prices). Same language state and {var}
// substitution as tr() in state.svelte.ts, kept in a separate table so this lane does not
// edit the shared i18n file. No em dashes or middle dots as separators (owner rules).

import { ui } from "../state.svelte.ts";

export const LIVE3B_STRINGS = {
  thpShowAll: { en: "Show all {n} presentations", th: "แสดงทั้งหมด {n} รายการ" },
  thpShowFewer: { en: "Show the first 10 only", th: "แสดงเฉพาะ 10 รายการแรก" },
  thpTitle: {
    en: "Thai public-sector median prices",
    th: "ราคากลางยาภาครัฐของไทย",
  },
  thpAnnouncementDate: {
    en: "16 Nov 2026",
    th: "16 พ.ย. 2569",
  },
  thpSourceLine: {
    en: "Source: Thai Ministry of Public Health median drug prices, announced {date}. File hash {hash}.",
    th: "ที่มา: ราคากลางยาของกระทรวงสาธารณสุข ประกาศเมื่อ {date} แฮชไฟล์ {hash}",
  },
  thpCaption: {
    en: "Candidate rows for {ingredient} in the Thai median price list",
    th: "รายการยาที่ใกล้เคียงกับ {ingredient} ในบัญชีราคากลางยาไทย",
  },
  thpColConfirm: {
    en: "This is the product I mean",
    th: "รายการนี้คือยาที่ต้องการ",
  },
  thpColName: {
    en: "Generic name",
    th: "ชื่อยาสามัญ",
  },
  thpColStrength: {
    en: "Strength",
    th: "ความแรง",
  },
  thpColForm: {
    en: "Dosage form",
    th: "รูปแบบยา",
  },
  thpColUnit: {
    en: "Unit",
    th: "หน่วย",
  },
  thpColPrice: {
    en: "Median price (THB per unit)",
    th: "ราคากลาง (บาทต่อหน่วย)",
  },
  thpConfirmHint: {
    en: "Tick This is the product I mean on one row before any value is shown.",
    th: "เลือกช่องรายการนี้คือยาที่ต้องการในหนึ่งรายการก่อน จึงจะแสดงมูลค่า",
  },
  thpPriceVat: {
    en: "Prices include VAT as published, for the unit shown in each row.",
    th: "ราคารวมภาษีมูลค่าเพิ่มตามที่ประกาศ โดยคิดตามหน่วยของแต่ละรายการ",
  },
  thpQtyLabel: {
    en: "Expected annual quantity (units)",
    th: "ปริมาณที่คาดว่าจะใช้ต่อปี (หน่วย)",
  },
  thpQtyHint: {
    en: "Enter the number of units, such as tablets or vials, expected in one year.",
    th: "กรอกจำนวนหน่วย เช่น เม็ดหรือขวด ที่คาดว่าจะใช้ในหนึ่งปี",
  },
  thpEmpty: {
    en: "The ingredient {ingredient} is not on the 16 Nov 2026 Thai median price list.",
    th: "ไม่พบ {ingredient} ในบัญชีราคากลางยาของไทย ฉบับวันที่ 16 พ.ย. 2569",
  },
  thpEmptyHint: {
    en: "The list covers only the drugs in the announcement. Absence does not mean the drug is unavailable in Thailand.",
    th: "บัญชีนี้มีเฉพาะยาที่อยู่ในประกาศ การไม่พบรายการไม่ได้หมายความว่าไม่มียาจำหน่ายในประเทศไทย",
  },
  thpCombination: {
    en: "Combination product. Choose it only if it is the product you mean.",
    th: "ยาเป็นสูตรผสม เลือกเฉพาะเมื่อตรงกับยาที่ต้องการ",
  },
  thpNotStated: {
    en: "Not stated",
    th: "ไม่ระบุ",
  },
  thpSelected: {
    en: "Selected row: {product}",
    th: "รายการที่เลือก: {product}",
  },
  thpNoPriceShort: {
    en: "No numeric price",
    th: "ไม่มีราคาเป็นตัวเลข",
  },
  thpNoPrice: {
    en: "The announcement gives no numeric median price for this row.",
    th: "ประกาศไม่ได้กำหนดราคากลางเป็นตัวเลขสำหรับรายการนี้",
  },
  thpRawNote: {
    en: "Note in the announcement: {text}",
    th: "หมายเหตุในประกาศ: {text}",
  },
  thpEstimateLabel: {
    en: "Estimate at the public-sector median price ceiling, not a sales forecast",
    th: "ประมาณการที่ราคากลางภาครัฐซึ่งเป็นเพดานราคา ไม่ใช่การพยากรณ์ยอดขาย",
  },
  thpEstimateValue: {
    en: "{value} THB per year",
    th: "{value} บาทต่อปี",
  },
  thpEstimateMath: {
    en: "{qty} units x {price} THB = {value} THB per year",
    th: "{qty} หน่วย x {price} บาท = {value} บาทต่อปี",
  },
} as const;

export type Live3bKey = keyof typeof LIVE3B_STRINGS;

/** Translate a LIVE-3b key with the current UI language; same substitution rules as tr(). */
export function t3b(key: Live3bKey, vars: Record<string, string | number> = {}): string {
  const text: string = LIVE3B_STRINGS[key][ui.lang];
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}
