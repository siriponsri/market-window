// Strings for LIVE-3d (Thai e-GP procurement awards). Same language state and
// {var} substitution as tr() in state.svelte.ts, kept in a separate table so
// this lane does not edit the shared i18n file. Keys are prefixed `egp`.
// No em dashes or middle dots as separators (owner rules). Thai is natural
// professional Thai.

import { ui } from "../state.svelte.ts";

export const LIVE3D_STRINGS = {
  egpTitle: {
    en: "Thai e-GP procurement awards",
    th: "ผลการจัดซื้อจัดจ้างภาครัฐผ่านระบบ e-GP",
  },
  egpCaption: {
    en: "e-GP contract awards matching {ingredient}",
    th: "ผลการจัดซื้อจัดจ้าง e-GP ที่ตรงกับคำค้น {ingredient}",
  },
  egpColDate: {
    en: "Transaction date",
    th: "วันที่เกิดรายการ",
  },
  egpColBuyer: {
    en: "Buyer",
    th: "หน่วยงานผู้ซื้อ",
  },
  egpColProject: {
    en: "Project name",
    th: "ชื่อโครงการ",
  },
  egpColMethod: {
    en: "Method",
    th: "วิธีจัดซื้อจัดจ้าง",
  },
  egpColBudget: {
    en: "Budget (THB)",
    th: "วงเงินงบประมาณ (บาท)",
  },
  egpColAgreed: {
    en: "Agreed price (THB)",
    th: "ราคาที่ตกลง (บาท)",
  },
  egpColWinners: {
    en: "Winner",
    th: "ผู้ชนะการเสนอราคา",
  },
  egpShowAll: { en: "Show all {n} projects", th: "แสดงทั้งหมด {n} โครงการ" },
  egpShowFewer: { en: "Show the first 10 only", th: "แสดงเฉพาะ 10 รายการแรก" },
  egpTotals: {
    en: "{total} projects found in FY {years}, showing {shown}",
    th: "พบ {total} โครงการในปีงบประมาณ {years} แสดง {shown} รายการ",
  },
  egpTruncated: {
    en: "The source reports more rows than one page of 100 per year. Only the first rows returned for each year are shown.",
    th: "แหล่งข้อมูลมีรายการมากกว่าหนึ่งหน้าซึ่งแสดงได้ 100 รายการต่อปี จึงแสดงเฉพาะรายการแรกที่ได้รับในแต่ละปี",
  },
  egpNote: {
    en: "Keyword matching on project names can include combination products. Check each project before relying on it.",
    th: "การค้นหาด้วยคำสำคัญจากชื่อโครงการอาจรวมถึงยาสูตรผสม ต้องตรวจสอบแต่ละโครงการก่อนนำไปใช้",
  },
  egpSource: {
    en: "Source: {source}. Fetched {time}.",
    th: "ที่มา: {source} ดึงข้อมูลเมื่อ {time}",
  },
  egpEmpty: {
    en: "No e-GP contract awards found for {ingredient} in FY {years}.",
    th: "ไม่พบผลการจัดซื้อจัดจ้าง e-GP สำหรับ {ingredient} ในปีงบประมาณ {years}",
  },
  egpEmptyHint: {
    en: "Keyword matching searches project names. A missing row does not mean the drug was not procured.",
    th: "การค้นหานี้ค้นจากคำสำคัญในชื่อโครงการ การไม่พบรายการไม่ได้หมายความว่าไม่ได้จัดซื้อยา",
  },
  egpNotStated: {
    en: "Not stated",
    th: "ไม่ระบุ",
  },
  egpContractNo: {
    en: "Contract {no}",
    th: "สัญญา {no}",
  },
} as const;

export type Live3dKey = keyof typeof LIVE3D_STRINGS;

/** Translate a LIVE-3d key with the current UI language; same substitution rules as tr(). */
export function t3d(key: Live3dKey, vars: Record<string, string | number> = {}): string {
  const text: string = LIVE3D_STRINGS[key][ui.lang];
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}
