// App state: language, theme, route and the evidence drawer. Storage is optional; every read and
// write is wrapped because it can throw (private windows, blocked site data).
import { translate, type Key } from "./i18n.ts";
import type { Lang } from "./dates.ts";
import type { Citation } from "./view.ts";

export type Theme = "light" | "dark";

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage is a convenience only */
  }
}

export const ui = $state<{ lang: Lang; theme: Theme; drawer: Citation | null }>({
  lang: "en",
  theme: "light",
  drawer: null,
});

export function initUi(): void {
  const params = new URLSearchParams(location.search);
  const lang = params.get("lang") ?? load("mw-lang") ?? (navigator.language?.startsWith("th") ? "th" : "en");
  const preferDark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = params.get("theme") ?? load("mw-theme") ?? (preferDark ? "dark" : "light");
  setLang(lang === "th" ? "th" : "en");
  setTheme(theme === "dark" ? "dark" : "light");
}

export function setLang(lang: Lang): void {
  ui.lang = lang;
  document.documentElement.lang = lang;
  save("mw-lang", lang);
}

export function setTheme(theme: Theme): void {
  ui.theme = theme;
  document.documentElement.dataset.theme = theme;
  save("mw-theme", theme);
}

/** Translate with the current language. Reads ui.lang, so templates update when it changes. */
export function tr(key: Key, vars?: Record<string, string | number>): string {
  return translate(ui.lang, key, vars);
}

// ---- hash routes: #/  #/drug/<id>[/<module>]?target=yyyy-mm-dd  #/scout  #/fto ----
export type Route =
  | { name: "start" }
  | { name: "drug"; id: string; module: string; target: string }
  | { name: "place"; place: "scout" | "fto" };

export const MODULES = ["overview", "market", "scout", "competitor", "scientific", "regulatory", "patent", "fto", "studio"] as const;

export function parseHash(hash: string): Route {
  const [path, query = ""] = hash.replace(/^#/, "").split("?");
  const parts = path.split("/").filter(Boolean);
  if (parts[0] === "drug" && parts[1]) {
    let id = parts[1];
    try {
      id = decodeURIComponent(parts[1]);
    } catch {
      /* keep the raw segment */
    }
    const module = (MODULES as readonly string[]).includes(parts[2] ?? "") ? parts[2] : "overview";
    return { name: "drug", id, module, target: new URLSearchParams(query).get("target") ?? "" };
  }
  if (parts[0] === "scout" || parts[0] === "fto") return { name: "place", place: parts[0] };
  return { name: "start" };
}

export function drugHash(id: string, module = "overview", target = ""): string {
  const base = `#/drug/${encodeURIComponent(id)}${module === "overview" ? "" : `/${module}`}`;
  return target ? `${base}?target=${target}` : base;
}

export const route = $state<{ current: Route }>({ current: { name: "start" } });

export function syncRoute(): void {
  route.current = parseHash(location.hash);
}

/** Keep the typed target in the URL without adding history entries. */
export function setTarget(target: string): void {
  const r = route.current;
  if (r.name !== "drug") return;
  route.current = { ...r, target };
  history.replaceState(null, "", drugHash(r.id, r.module, target));
}

// ---- evidence drawer: Esc and Close return focus to the citation that opened it ----
let lastFocus: HTMLElement | null = null;

export function openCite(citation: Citation, opener: HTMLElement): void {
  lastFocus = opener;
  ui.drawer = citation;
}

export function closeCite(): void {
  ui.drawer = null;
  lastFocus?.focus();
  lastFocus = null;
}
