// MONITOR-1 strings. Mirrors tr() lookup with the current ui.lang and {name}
// placeholders. Keys are prefixed `mon`. No em dashes or middle dots.

import type { Lang } from "../dates.ts";
import { ui } from "../state.svelte.ts";

type Entry = { en: string; th: string };

export const MONITOR_STRINGS = {
  monPickHint: { en: "Select a drug on the left to read its latest report.", th: "เลือกยาทางซ้ายเพื่ออ่านรายงานล่าสุด" },
  monNav: { en: "Monitor", th: "ติดตาม" },
  monTitle: { en: "Market and patent watch", th: "ติดตามแนวโน้มตลาดและสิทธิบัตร" },
  monSubtitle: {
    en: "Track market and patent changes for a drug ingredient. Each report includes links to its sources.",
    th: "ติดตามความเปลี่ยนแปลงด้านตลาดและสิทธิบัตรของตัวยา พร้อมลิงก์แหล่งอ้างอิงในรายงาน",
  },
  monNotice: {
    en: "AI summary from cited sources. Check the sources before you rely on it.",
    th: "สรุปโดย AI จากแหล่งที่อ้างอิง โปรดตรวจสอบก่อนใช้ตัดสินใจ",
  },
  monWatchHeading: { en: "Watch list", th: "รายการที่ติดตาม" },
  monWatchEmpty: {
    en: "No drugs are being watched yet.",
    th: "ยังไม่มียาที่กำลังติดตาม",
  },
  monColIngredient: { en: "Ingredient", th: "ตัวยา" },
  monColFrequency: { en: "Frequency", th: "ความถี่" },
  monColNextRun: { en: "Next run", th: "รอบถัดไป" },
  monColLastReport: { en: "Last report", th: "รายงานล่าสุด" },
  monDaily: { en: "Daily", th: "ทุกวัน" },
  monWeekly: { en: "Weekly", th: "ทุกสัปดาห์" },
  monDailyAt: { en: "Daily at 06:00 Bangkok time", th: "ทุกวัน เวลา 06:00 น. ตามเวลาไทย" },
  monWeekdayOn: { en: "Weekly on {day} at 06:00 Bangkok time", th: "ทุกวัน{day} เวลา 06:00 น. ตามเวลาไทย" },
  monNever: { en: "Not run yet", th: "ยังไม่เคยรัน" },
  monView: { en: "View report", th: "ดูรายงาน" },
  monViewing: { en: "Viewing", th: "กำลังดู" },
  monAddHeading: { en: "Add a drug to watch", th: "เพิ่มยาเพื่อติดตาม" },
  monIngredientLabel: { en: "Drug name or ingredient", th: "ชื่อยาหรือตัวยา" },
  monIngredientPlaceholder: { en: "For example: metformin", th: "ตัวอย่าง: metformin" },
  monFrequencyLabel: { en: "Report frequency", th: "ความถี่ของรายงาน" },
  monWeekdayLabel: { en: "Day of the week", th: "วันในสัปดาห์" },
  monAdd: { en: "Add to watch list", th: "เพิ่มในรายการติดตาม" },
  monAdding: { en: "Adding", th: "กำลังเพิ่ม" },
  monLimits: {
    en: "Limits: up to {maxActive} active items, {addPerIp} new per day, {ttlDays} days until expiry unless refreshed.",
    th: "ข้อจำกัด: ติดตามได้สูงสุด {maxActive} รายการ เพิ่มใหม่ได้ {addPerIp} รายการต่อวัน หมดอายุใน {ttlDays} วันหากไม่มีการอัปเดต",
  },
  monNoDelete: { en: "Additions cannot be deleted by the public.", th: "ผู้ใช้ทั่วไปไม่สามารถลบรายการได้" },
  monActiveCount: { en: "{active} of {maxActive} active items used", th: "ใช้ไป {active} จาก {maxActive} รายการ" },
  monDuplicate: {
    en: "This ingredient is already watched. Showing the existing item.",
    th: "ตัวยานี้อยู่ในรายการแล้ว แสดงรายการเดิม",
  },
  monAdded: { en: "Added to the watch list.", th: "เพิ่มในรายการติดตามแล้ว" },
  monWeekday0: { en: "Sunday", th: "อาทิตย์" },
  monWeekday1: { en: "Monday", th: "จันทร์" },
  monWeekday2: { en: "Tuesday", th: "อังคาร" },
  monWeekday3: { en: "Wednesday", th: "พุธ" },
  monWeekday4: { en: "Thursday", th: "พฤหัสบดี" },
  monWeekday5: { en: "Friday", th: "ศุกร์" },
  monWeekday6: { en: "Saturday", th: "เสาร์" },
  monErrIngredient: { en: "Enter a drug name or ingredient (2 to 80 characters).", th: "กรอกชื่อยาหรือตัวยา (2 ถึง 80 ตัวอักษร)" },
  monErrFrequency: { en: "Choose Daily or Weekly.", th: "เลือกทุกวันหรือทุกสัปดาห์" },
  monErrWeekday: { en: "Choose a day of the week for weekly reports.", th: "เลือกวันในสัปดาห์สำหรับรายงานรายสัปดาห์" },
  monErrAddFailed: { en: "Could not add this item: {message}", th: "เพิ่มรายการไม่สำเร็จ: {message}" },
  monErrRateLimited: {
    en: "The limit was reached or the service is busy. Try again later.",
    th: "ถึงขีดจำกัดหรือบริการไม่ว่าง กรุณาลองใหม่ภายหลัง",
  },
  monErrWatchLoad: { en: "Could not load the watch list.", th: "โหลดรายการติดตามไม่สำเร็จ" },
  monRetry: { en: "Try again", th: "ลองอีกครั้ง" },
  monNoReport: { en: "No report has been generated for this item yet.", th: "ยังไม่มีรายงานสำหรับรายการนี้" },
  monReportHeading: { en: "Trend report", th: "รายงานแนวโน้ม" },
  monReportDate: { en: "Report date {date}", th: "วันที่รายงาน {date}" },
  monProviders: { en: "Written by {writer} with research from {research}", th: "เขียนโดย {writer} และค้นคว้าโดย {research}" },
  monProviderResearch: { en: "Research: {provider}", th: "ค้นคว้า: {provider}" },
  monProviderWriter: { en: "Writer: {provider}", th: "เขียน: {provider}" },
  monProviderNone: { en: "not recorded", th: "ไม่มีข้อมูล" },
  monAbout: { en: "How this report was made", th: "ที่มาของรายงานฉบับนี้" },
  monCalls: { en: "Model calls: {n}", th: "เรียกโมเดล: {n} ครั้ง" },
  monDropped: { en: "Items dropped by validation: {n}", th: "รายการที่ถูกตัดโดยการตรวจสอบ: {n}" },
  monSkipped: { en: "This run was skipped: {reason}", th: "รอบนี้ถูกข้าม: {reason}" },
  monHistory: { en: "Report history", th: "ประวัติรายงาน" },
  monHistoryDate: { en: "{date}", th: "{date}" },
  monSectionMarket: { en: "Market trend", th: "แนวโน้มตลาด" },
  monSectionPatent: { en: "Patent trend", th: "แนวโน้มสิทธิบัตร" },
  monSectionSummary: { en: "Summary", th: "สรุป" },
  monSectionNext: { en: "Next actions", th: "สิ่งที่ควรทำต่อ" },
  monEmptySection: { en: "No verified items in this section.", th: "ไม่มีรายการที่ผ่านการตรวจสอบในหัวข้อนี้" },
  monSourceOfficial: { en: "Official", th: "ทางการ" },
  monSourceWeb: { en: "Web", th: "เว็บ" },
  monSources: { en: "Sources", th: "แหล่งอ้างอิง" },
  monLoading: { en: "Loading", th: "กำลังโหลด" },
  monReportLoadFailed: { en: "Could not load the report.", th: "โหลดรายงานไม่สำเร็จ" },
  monRefresh: { en: "Refresh", th: "รีเฟรช" },
  monDisclaimer: {
    en: "Decision support only. Not legal advice. Qualified counsel determines freedom to operate.",
    th: "ใช้สนับสนุนการตัดสินใจเท่านั้น ไม่ใช่คำแนะนำทางกฎหมาย ที่\u2060ปรึกษา\u2060กฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO)",
  },
} satisfies Record<string, Entry>;

export type MonitorKey = keyof typeof MONITOR_STRINGS;

/** Translate a monitor string with the current language, mirroring tr(). */
export function t(key: MonitorKey, vars: Record<string, string | number> = {}, lang: Lang = ui.lang): string {
  const text: string = MONITOR_STRINGS[key][lang];
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}

const WEEKDAY_KEYS: MonitorKey[] = [
  "monWeekday0",
  "monWeekday1",
  "monWeekday2",
  "monWeekday3",
  "monWeekday4",
  "monWeekday5",
  "monWeekday6",
];

export function weekdayKey(weekday: number): MonitorKey {
  const index = ((Math.floor(weekday) % 7) + 7) % 7;
  return WEEKDAY_KEYS[index] ?? "monWeekday1";
}
