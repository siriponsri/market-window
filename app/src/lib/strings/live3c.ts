// LIVE-3c strings: claim-to-passage locator. Mirrors the tr() lookup with the
// current ui.lang and {name} placeholders. Keys are prefixed psg. No em dashes or
// middle dots (owner rule). Thai is natural professional Thai.

import type { Lang } from "../dates.ts";
import { ui } from "../state.svelte.ts";

type Entry = { en: string; th: string };

export const LIVE3C_STRINGS = {
  psgEyebrow: { en: "Patent passage locator", th: "ตัวค้นย่อหน้าสิทธิบัตร" },
  psgNav: { en: "Passages", th: "ค้นย่อหน้า" },
  psgTitle: { en: "Claim to passage locator", th: "ค้นย่อหน้าสิทธิบัตรจากข้อถือสิทธิ" },
  psgLede: {
    en: "Paste one claim, then fetch a patent's claims and description from the patent text service or paste the patent text. Passages are ranked with BM25 term matching in this browser.",
    th: "วางข้อถือสิทธิหนึ่งข้อ แล้วดึงข้อถือสิทธิและคำบรรยายของสิทธิบัตรจากบริการข้อความสิทธิบัตร หรือวางข้อความสิทธิบัตรเอง ระบบจะจัดอันดับย่อหน้าด้วยการจับคำแบบ BM25 ในเบราว์เซอร์นี้",
  },
  psgInputHeading: { en: "Claim and patent text", th: "ข้อถือสิทธิและข้อความสิทธิบัตร" },
  psgClaimLabel: { en: "Claim text", th: "ข้อความข้อถือสิทธิ" },
  psgClaimPlaceholder: {
    en: "Paste the claim you want to check",
    th: "วางข้อถือสิทธิที่ต้องการตรวจสอบ",
  },
  psgClaimHint: {
    en: "The full claim, including any preamble and wherein clauses.",
    th: "ข้อถือสิทธิฉบับเต็ม รวมอารัมภบทและส่วนขยายความ (wherein) ถ้ามี",
  },
  psgSourceLegend: { en: "Patent source", th: "แหล่งข้อความสิทธิบัตร" },
  psgPubLabel: { en: "Publication number", th: "เลขประกาศสิทธิบัตร" },
  psgPubPlaceholder: { en: "For example EP2821418B1", th: "ตัวอย่าง EP2821418B1" },
  psgFetch: { en: "Fetch and rank", th: "ดึงข้อมูลและจัดอันดับ" },
  psgFetching: { en: "Fetching", th: "กำลังดึงข้อมูล" },
  psgFetchingStatus: {
    en: "Fetching claims and description from the patent text service.",
    th: "กำลังดึงข้อถือสิทธิและคำบรรยายจากบริการข้อความสิทธิบัตร",
  },
  psgOr: { en: "or paste patent text", th: "หรือวางข้อความสิทธิบัตร" },
  psgPasteLabel: { en: "Patent text", th: "ข้อความสิทธิบัตร" },
  psgPastePlaceholder: {
    en: "Paste description paragraphs with [0001] markers and numbered claims",
    th: "วางย่อหน้าคำบรรยายที่มีเครื่องหมาย [0001] และข้อถือสิทธิที่กำกับเลขข้อ",
  },
  psgPasteHint: {
    en: "Paragraph markers like [0012] and claim numbers are kept as locators. Headings such as Claims and Description are recognised.",
    th: "เครื่องหมายย่อหน้าเช่น [0012] และเลขข้อถือสิทธิจะถูกเก็บไว้เป็นตำแหน่งอ้างอิง ระบบรู้จักหัวข้อข้อถือสิทธิและรายละเอียดการประดิษฐ์ (Claims, Description)",
  },
  psgUsePaste: { en: "Use pasted text", th: "ใช้ข้อความที่วาง" },
  psgErrorPasteHint: {
    en: "The publication could not be fetched. Paste the patent text above and continue.",
    th: "ดึงข้อมูลสิทธิบัตรไม่สำเร็จ วางข้อความสิทธิบัตรด้านบนแล้วดำเนินการต่อได้",
  },
  psgResultsHeading: { en: "Ranked candidate passages", th: "ย่อหน้าที่อาจเกี่ยวข้องซึ่งจัดอันดับแล้ว" },
  psgDocumentLabel: { en: "Document used:", th: "เอกสารที่ใช้:" },
  psgRequested: { en: "requested {id}", th: "ร้องขอ {id}" },
  psgFetchedAt: { en: "Fetched {time}", th: "ดึงเมื่อ {time}" },
  psgPastedSource: { en: "Pasted patent text", th: "ข้อความสิทธิบัตรที่วาง" },
  psgPassageCount: { en: "{n} passages", th: "{n} ย่อหน้า" },
  psgTableLabel: {
    en: "Ranked passage table, scroll sideways to see every column",
    th: "ตารางย่อหน้าที่จัดอันดับ เลื่อนแนวนอนเพื่อดูทุกคอลัมน์",
  },
  psgTableCaption: {
    en: "Ranked candidate passages, each an unverified candidate",
    th: "ย่อหน้าที่อาจเกี่ยวข้องซึ่งจัดอันดับแล้ว แต่ละรายการยังไม่ตรวจสอบ",
  },
  psgColRank: { en: "Rank", th: "อันดับ" },
  psgColLocator: { en: "Locator", th: "ตำแหน่งอ้างอิง" },
  psgColPassage: { en: "Passage excerpt", th: "ข้อความย่อหน้า" },
  psgColStatus: { en: "Status", th: "สถานะ" },
  psgColScore: { en: "Score (BM25)", th: "คะแนน (BM25)" },
  psgUnverified: { en: "Unverified candidate", th: "ยังไม่ตรวจสอบ" },
  psgNeedClaim: { en: "Enter a claim to rank passages.", th: "กรอกข้อถือสิทธิเพื่อจัดอันดับย่อหน้า" },
  psgNeedSource: {
    en: "Fetch a publication or paste patent text to rank passages.",
    th: "ดึงข้อมูลจากเลขประกาศหรือวางข้อความสิทธิบัตรเพื่อจัดอันดับย่อหน้า",
  },
  psgNoResults: {
    en: "No candidate passages were found for this input.",
    th: "ไม่พบย่อหน้าที่อาจเกี่ยวข้องสำหรับข้อมูลนี้",
  },
  psgTopCount: { en: "Showing the top {n} passages.", th: "แสดง {n} ย่อหน้าอันดับแรก" },
  psgNotice: {
    en: "Lexical ranking only (BM25), a reduced form of the published selector; it does not assess novelty, infringement or freedom to operate. Qualified counsel decides.",
    th: "จัดอันดับเชิงคำศัพท์เท่านั้น (BM25) เป็นรูปแบบย่อของตัวคัดเลือกที่เผยแพร่ไว้ ไม่ได้ประเมินความใหม่ การละเมิดสิทธิบัตร หรือเสรีภาพในการดำเนินการ ที่\u2060ปรึกษา\u2060กฎหมายที่มีคุณสมบัติเป็นผู้ตัดสิน",
  },
} satisfies Record<string, Entry>;

export type Live3cKey = keyof typeof LIVE3C_STRINGS;

/** Translate a LIVE-3c string with the current language, mirroring tr(). */
export function t3c(key: Live3cKey, vars: Record<string, string | number> = {}, lang: Lang = ui.lang): string {
  const text: string = LIVE3C_STRINGS[key][lang];
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}
