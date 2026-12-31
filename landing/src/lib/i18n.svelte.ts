import { strings, type Lang, type StringKey } from "../strings";
import { applyLanguage, DEFAULT_LANG, LANG_STORAGE_KEY, pickLang, storeLang } from "./lang";

// Reactive language state for the Svelte islands (language toggle, accessible labels).
export const i18n = $state<{ lang: Lang }>({ lang: DEFAULT_LANG });

export function t(key: StringKey): string {
  return strings[key][i18n.lang];
}

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Reads ?lang= then the saved choice, applies it to the static HTML and returns it. */
export function initLang(): Lang {
  let query: string | null = null;
  try {
    query = new URLSearchParams(window.location.search).get("lang");
  } catch {
    query = null;
  }
  let stored: string | null = null;
  try {
    stored = browserStorage()?.getItem(LANG_STORAGE_KEY) ?? null;
  } catch {
    stored = null;
  }
  const lang = pickLang(query, stored);
  setLang(lang);
  return lang;
}

export function setLang(lang: Lang): void {
  const url = new URL(window.location.href);
  if (url.searchParams.has("lang") && url.searchParams.get("lang") !== lang) {
    url.searchParams.set("lang", lang);
    history.replaceState(history.state, "", url);
  }
  i18n.lang = lang;
  storeLang(browserStorage(), lang);
  applyLanguage(lang, document);
}
