import { strings, type Lang, type StringKey } from "../strings.ts";

// The landing and /app/ share one origin and one language preference.
export const LANG_STORAGE_KEY = "mw-lang";
export const DEFAULT_LANG: Lang = "en";

export function isLang(value: unknown): value is Lang {
  return value === "th" || value === "en";
}

/** Query parameter wins over the stored choice; English is the default. */
export function pickLang(query: string | null | undefined, stored: string | null | undefined): Lang {
  if (isLang(query)) return query;
  if (isLang(stored)) return stored;
  return DEFAULT_LANG;
}

export function otherLang(lang: Lang): Lang {
  return lang === "th" ? "en" : "th";
}

export function hasKey(key: string): key is StringKey {
  return Object.prototype.hasOwnProperty.call(strings, key);
}

export function translate(lang: Lang, key: StringKey): string {
  return strings[key][lang];
}

export function readStoredLang(storage: Pick<Storage, "getItem"> | null | undefined, key = LANG_STORAGE_KEY): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export function storeLang(storage: Pick<Storage, "setItem"> | null | undefined, lang: Lang, key = LANG_STORAGE_KEY): void {
  if (!storage) return;
  try {
    storage.setItem(key, lang);
  } catch {
    // Private browsing or disabled storage: the choice simply does not persist.
  }
}

// Thai compounds that the browser would otherwise split across lines ("สิทธิ" then "บัตร").
// A word joiner (U+2060) between the two parts forbids the break without showing anything.
const THAI_COMPOUNDS = ["สิทธิบัตร", "ชีวสมมูล", "วันที่", "ใบสั่งยา", "คู่แข่ง", "ผู้ถือสิทธิ์", "แหล่งข้อมูล", "แหล่งทางการ", "การตัดสินใจ", "ตัดสินใจ", "ผู้เข้าร่วม", "การทดลอง", "แชตบอท", "ที่ปรึกษา", "จดทะเบียน", "ความต้องการ", "การใช้ยา", "ตัวยาสำคัญ", "แหล่งอ้างอิง", "ข้อมูลสด", "รายสัปดาห์", "สามคำถาม", "ก่อนลงทุน", "ที่ต้องตอบ", "พร้อม", "ตามรอบ", "โรงพยาบาล", "ความแรง", "รายเดือน", "จ่ายออก", "บอกว่า", "ดึงมา", "ที่มีหลักฐาน", "หลักฐาน", "วันหมดอายุ", "บางส่วน", "ของคุณ", "หมดอายุ", "ผู้ใช้ทั่วไป", "ถ้าเลือก"];
const JOINER = String.fromCharCode(0x2060);
// Joiners hide the word boundary from the Thai segmenter, so a zero-width space restores it between Thai letters.
const BREAK = String.fromCharCode(0x200b);
const THAI_NEIGHBOUR = /[\u0e01-\u0e4e]/;

/** Joins the characters of known Thai compounds so a line break never lands inside one. */
export function protectThai(text: string): string {
  let out = text;
  for (const word of THAI_COMPOUNDS) {
    if (!out.includes(word)) continue;
    const joined = Array.from(word).join(JOINER);
    const parts = out.split(word);
    out = parts.reduce((text, part) => {
      const before = THAI_NEIGHBOUR.test(text.slice(-1)) ? BREAK : "";
      const after = THAI_NEIGHBOUR.test(part.charAt(0)) ? BREAK : "";
      return text + before + joined + after + part;
    });
  }
  return out.replaceAll("Market Window", "Market\u00a0Window");
}

export interface LangContext {
  lang: Lang;
  storage: Pick<Storage, "getItem" | "setItem"> | null;
}

/** Pure state transition shared by the toggle and its tests. */
export function chooseLang(state: LangContext, next: Lang): LangContext {
  storeLang(state.storage, next);
  return { lang: next, storage: state.storage };
}

/**
 * Applies a language to the static landing HTML: document language, page metadata and every
 * element tagged with data-i18n (text) or data-i18n-aria (accessible name).
 */
export function applyLanguage(lang: Lang, doc: Document): void {
  doc.documentElement.lang = lang;
  const titleKey: StringKey = "meta.landing.title";
  const descKey: StringKey = "meta.landing.desc";
  doc.title = translate(lang, titleKey);
  doc.querySelector('meta[name="description"]')?.setAttribute("content", translate(lang, descKey));

  doc.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n ?? "";
    if (hasKey(key)) el.textContent = lang === "th" ? protectThai(translate(lang, key)) : translate(lang, key);
  });
  doc.querySelectorAll<HTMLElement>("[data-i18n-ph]").forEach((el) => {
    const key = el.dataset.i18nPh ?? "";
    if (hasKey(key)) el.setAttribute("placeholder", translate(lang, key));
  });
  doc.querySelectorAll<HTMLImageElement>("img[data-shot]").forEach((img) => {
    img.setAttribute("src", `/shots/metformin-${img.dataset.shot}-${lang}.png`);
  });
  doc.querySelectorAll<HTMLElement>("[data-i18n-alt]").forEach((el) => {
    const key = el.dataset.i18nAlt ?? "";
    if (hasKey(key)) el.setAttribute("alt", translate(lang, key));
  });
  doc.querySelectorAll<HTMLElement>("[data-i18n-aria]").forEach((el) => {
    const key = el.dataset.i18nAria ?? "";
    if (hasKey(key)) el.setAttribute("aria-label", translate(lang, key));
  });
}
