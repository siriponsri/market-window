import { strings, type Lang, type StringKey } from "../strings";

// The landing and /app/ share one origin and one language preference.
export const LANG_STORAGE_KEY = "mw-lang";
export const DEFAULT_LANG: Lang = "th";

export function isLang(value: unknown): value is Lang {
  return value === "th" || value === "en";
}

/** Query parameter wins over the stored choice; Thai is the default. */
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
    if (hasKey(key)) el.textContent = translate(lang, key);
  });
  doc.querySelectorAll<HTMLElement>("[data-i18n-aria]").forEach((el) => {
    const key = el.dataset.i18nAria ?? "";
    if (hasKey(key)) el.setAttribute("aria-label", translate(lang, key));
  });
}
