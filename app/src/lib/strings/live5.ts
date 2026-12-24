// LIVE-5 strings: bring-your-own-key assistant panel. Mirrors the tr() lookup with the
// current ui.lang and {name} placeholders. Keys are prefixed ast. No em dashes or
// middle dots (owner rule). Thai is natural professional Thai.

import type { Lang } from "../dates.ts";
import { ui } from "../state.svelte.ts";

type Entry = { en: string; th: string };

export const LIVE5_STRINGS = {
  astHeading: { en: "Ask about this record", th: "ถามเกี่ยวกับบันทึกนี้" },
  astNotice: {
    en: "Your question and the facts listed below are sent to OpenRouter and the model provider you choose, using your key and your credit. Market Window never receives your key.",
    th: "คำถามของคุณและข้อเท็จจริงด้านล่างจะถูกส่งไปยัง OpenRouter และผู้ให้บริการโมเดลที่คุณเลือก โดยใช้คีย์และเครดิตของคุณ Market Window ไม่ได้รับคีย์ของคุณ",
  },
  astKeyLabel: { en: "OpenRouter API key", th: "คีย์ API ของ OpenRouter" },
  astKeyPlaceholder: { en: "Paste your key (starts with sk-or-)", th: "วางคีย์ของคุณ (ขึ้นต้นด้วย sk-or-)" },
  astKeyHelp: {
    en: "The key stays in this tab unless you tick the box below. Keep it out of shared computers.",
    th: "คีย์จะอยู่ในแท็บนี้เท่านั้น เว้นแต่คุณจะติ๊กช่องด้านล่าง ควรเลี่ยงการใช้บนคอมพิวเตอร์ที่ใช้ร่วมกัน",
  },
  astRemember: { en: "Remember on this device", th: "จดจำไว้บนอุปกรณ์นี้" },
  astRememberNote: {
    en: "Saved in this browser's storage on this device. Anyone using this browser profile can use the key.",
    th: "บันทึกไว้ในพื้นที่จัดเก็บของเบราว์เซอร์บนอุปกรณ์นี้ ใครก็ตามที่ใช้โปรไฟล์เบราว์เซอร์นี้สามารถใช้คีย์ได้",
  },
  astForget: { en: "Forget key", th: "ลบคีย์ที่บันทึกไว้" },
  astKeyHeld: { en: "Key held for this tab only.", th: "เก็บคีย์ไว้เฉพาะแท็บนี้" },
  astKeyRemembered: { en: "Key saved on this device.", th: "บันทึกคีย์ไว้บนอุปกรณ์นี้แล้ว" },
  astModelLabel: { en: "Model", th: "โมเดล" },
  astModelLoading: { en: "Loading models", th: "กำลังโหลดรายการโมเดล" },
  astModelEmpty: { en: "No models are available right now.", th: "ยังไม่มีโมเดลที่ใช้ได้ในขณะนี้" },
  astModelFallback: {
    en: "The model list could not be loaded. Using {model} as a fallback.",
    th: "โหลดรายการโมเดลไม่สำเร็จ จึงใช้ {model} เป็นโมเดลสำรอง",
  },
  astModelNote: {
    en: "Default picks the cheapest fast model available. You can choose another from the list.",
    th: "ค่าเริ่มต้นจะเลือกโมเดลที่เร็วและประหยัดที่สุดที่ใช้ได้ คุณเลือกโมเดลอื่นจากรายการได้",
  },
  astQuestionLabel: { en: "Your question", th: "คำถามของคุณ" },
  astQuestionPlaceholder: {
    en: "For example: which patents expire after 2030?",
    th: "ตัวอย่าง: สิทธิบัตรใดหมดอายุหลังปี 2030",
  },
  astAsk: { en: "Ask", th: "ถาม" },
  astStop: { en: "Stop", th: "หยุด" },
  astAnswerHeading: { en: "Answer", th: "คำตอบ" },
  astAnswerModel: { en: "Answer from {model}", th: "คำตอบจาก {model}" },
  astAnswerNote: {
    en: "A model wrote this from the facts sent. It can be wrong. Open the cited source before you rely on it.",
    th: "โมเดลเขียนคำตอบนี้จากข้อเท็จจริงที่ส่งไป อาจผิดพลาดได้ ควรเปิดแหล่งที่มาที่อ้างอิงก่อนนำไปใช้",
  },
  astDisclaimer: {
    en: "Decision support only. Not legal advice. Qualified counsel determines freedom to operate.",
    th: "ใช้สนับสนุนการตัดสินใจเท่านั้น ไม่ใช่คำแนะนำทางกฎหมาย ที่\u2060ปรึกษา\u2060กฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO)",
  },
  astFactsSummary: { en: "Facts sent ({n})", th: "ข้อเท็จจริงที่ส่ง ({n})" },
  astFactsEmpty: {
    en: "No fetched facts are available to send yet. The question can still be asked, and the model will say the record does not contain the answer.",
    th: "ยังไม่มีข้อเท็จจริงที่ดึงมาแล้วให้ส่ง คำถามยังถามได้ และโมเดลจะตอบว่าบันทึกนี้ไม่มีคำตอบนั้น",
  },
  astFactsTruncated: {
    en: "The facts were capped at {n} characters. Later or longer items were shortened or left out ({dropped} dropped).",
    th: "ข้อเท็จจริงถูกจำกัดไว้ที่ {n} อักขระ รายการที่ยาวหรืออยู่หลังสุดจึงถูกย่อหรือตัดออก ({dropped} รายการ)",
  },
  astFactSource: { en: "Source: {source}", th: "แหล่งที่มา: {source}" },
  astFactFetched: { en: "Fetched {time}", th: "ดึงเมื่อ {time}" },
  astFactLink: { en: "Open source", th: "เปิดแหล่งที่มา" },
  astErrBadKey: {
    en: "OpenRouter rejected this key (401). Check the key and try again.",
    th: "OpenRouter ปฏิเสธคีย์นี้ (401) ตรวจสอบคีย์แล้วลองอีกครั้ง",
  },
  astErrNoCredit: {
    en: "OpenRouter reports no credit for this key (402). Add credit to your OpenRouter account.",
    th: "OpenRouter แจ้งว่าคีย์นี้ไม่มีเครดิตคงเหลือ (402) กรุณาเติมเครดิตในบัญชี OpenRouter ของคุณ",
  },
  astErrRateLimit: {
    en: "OpenRouter is rate limiting requests (429). Try again in {seconds} seconds.",
    th: "OpenRouter จำกัดอัตราการเรียกใช้ (429) ลองอีกครั้งในอีก {seconds} วินาที",
  },
  astErrRateLimitPlain: {
    en: "OpenRouter is rate limiting requests (429). Wait a moment and try again.",
    th: "OpenRouter จำกัดอัตราการเรียกใช้ (429) รอสักครู่แล้วลองอีกครั้ง",
  },
  astErrNetwork: {
    en: "Could not reach OpenRouter. Check your connection and try again.",
    th: "เชื่อมต่อ OpenRouter ไม่ได้ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง",
  },
  astErrAborted: { en: "The request was stopped.", th: "หยุดคำขอแล้ว" },
  astErrMissingKey: { en: "Enter your OpenRouter key first.", th: "กรอกคีย์ OpenRouter ของคุณก่อน" },
  astErrMissingModel: { en: "Choose a model first.", th: "เลือกโมเดลก่อน" },
  astErrMissingQuestion: { en: "Type a question first.", th: "พิมพ์คำถามก่อน" },
  astErrBadRequest: {
    en: "OpenRouter could not use this request (HTTP {status}). Try another model or a shorter question.",
    th: "OpenRouter ไม่สามารถใช้คำขอนี้ได้ (HTTP {status}) ลองเปลี่ยนโมเดลหรือย่อคำถามให้สั้นลง",
  },
  astErrServer: {
    en: "OpenRouter had a problem (HTTP {status}). Try again later.",
    th: "OpenRouter เกิดข้อขัดข้อง (HTTP {status}) ลองอีกครั้งภายหลัง",
  },
  astErrBadResponse: {
    en: "OpenRouter returned an answer that could not be read. Try again.",
    th: "OpenRouter ส่งคำตอบที่อ่านไม่ได้ ลองอีกครั้ง",
  },
  astErrModels: {
    en: "The model list could not be loaded from OpenRouter. Questions may still work with the fallback model.",
    th: "โหลดรายการโมเดลจาก OpenRouter ไม่สำเร็จ คำถามอาจยังใช้ได้กับโมเดลสำรอง",
  },
} satisfies Record<string, Entry>;

export type Live5Key = keyof typeof LIVE5_STRINGS;

/** Translate a LIVE-5 string with the current language, mirroring tr(). */
export function t5(key: Live5Key, vars: Record<string, string | number> = {}, lang: Lang = ui.lang): string {
  const text: string = LIVE5_STRINGS[key][lang];
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}
