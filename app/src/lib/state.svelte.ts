// App state: language, theme, route and the evidence drawer. Storage is optional; every read and
// write is wrapped because it can throw (private windows, blocked site data).
import { translate, type Key } from "./i18n.ts";
import type { Lang } from "./dates.ts";
import type { DrawerCite } from "./contract.ts";
import { EVIDENCE_MODULES } from "./g3/index.ts";
import type { Field, Trace } from "./research/index.ts";

export type Theme = "light" | "dark";

/** What the research evidence drawer shows: one field and its source and receipt trace. */
export type ResearchDrawer = { fieldId: string; label: Field["label"]; trace: Trace | null };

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

/** `drawerAsOf` is set for a historical replay default view: the drawer then hides any date after it. */
export const ui = $state<{
  lang: Lang; theme: Theme; drawer: DrawerCite | null; drawerAsOf: string | null;
  researchDrawer: ResearchDrawer | null;
}>({
  lang: "en",
  theme: "light",
  drawer: null,
  drawerAsOf: null,
  researchDrawer: null,
});

export function initUi(): void {
  const params = new URLSearchParams(location.search);
  const requested = params.get("lang");
  const lang = requested === "th" || requested === "en" ? requested : load("mw-lang");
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

// ---- hash routes: #/  #/drug/<id>[/<module>]?target=yyyy-mm-dd  #/live/<ingredient>?typed=<name>  #/drug/<id>/research  #/scout  #/fto  #/patent  #/portfolio  #/papers[/<kind>[/<drug id>]]  #/workspace ----
export type Route =
  | { name: "start" }
  | { name: "drug"; id: string; module: string; target: string }
  | { name: "live"; ingredient: string; typed: string }
  | { name: "monitor" }
  | { name: "compare" }
  | { name: "passages" }
  | { name: "place"; place: "scout" | "fto" | "patent" }
  | { name: "portfolio" }
  | { name: "papers"; kind: PaperKind | ""; id: string }
  | { name: "workspace" }
  | { name: "replay" }
  | { name: "replayCase"; id: string };

/** Working documents built on this device from the reader's own saved work. Portfolio has no drug id. */
export const PAPER_KINDS = ["fto", "letter", "proposal", "portfolio"] as const;
export type PaperKind = (typeof PAPER_KINDS)[number];

export const MODULES = ["overview", "market", "scout", "competitor", "scientific", "regulatory", "patent", "fto", "studio", "research", "locator"] as const;

/** Frozen G3 module slugs. A view for a slug lives in components/g3/{a,b,c}/ in a file named after it. */
export const G3_SLUGS = ["market", "scout", "competitor", "scientific", "regulatory", "patent", "fto", "studio", "portfolio"] as const;
export type G3Slug = (typeof G3_SLUGS)[number];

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
  if (parts[0] === "live" && parts[1]) {
    let ingredient = parts[1];
    try {
      ingredient = decodeURIComponent(parts[1]);
    } catch {
      /* keep the raw segment */
    }
    return { name: "live", ingredient, typed: new URLSearchParams(query).get("typed") ?? "" };
  }
  if (parts[0] === "monitor") return { name: "monitor" };
  if (parts[0] === "compare") return { name: "compare" };
  if (parts[0] === "passages") return { name: "passages" };
  if (parts[0] === "replay") {
    if (!parts[1]) return { name: "replay" };
    let id = parts[1];
    try {
      id = decodeURIComponent(parts[1]);
    } catch {
      /* keep the raw segment */
    }
    return { name: "replayCase", id };
  }
  if (parts[0] === "portfolio") return { name: "portfolio" };
  if (parts[0] === "papers") {
    const kind = PAPER_KINDS.find((item) => item === parts[1]) ?? "";
    let id = kind ? parts[2] ?? "" : "";
    try {
      id = decodeURIComponent(id);
    } catch {
      /* keep the raw segment */
    }
    return { name: "papers", kind, id };
  }
  if (parts[0] === "workspace") return { name: "workspace" };
  if (parts[0] === "scout" || parts[0] === "fto" || parts[0] === "patent") return { name: "place", place: parts[0] };
  return { name: "start" };
}

export function drugHash(id: string, module = "overview", target = ""): string {
  const base = `#/drug/${encodeURIComponent(id)}${module === "overview" ? "" : `/${module}`}`;
  return target ? `${base}?target=${target}` : base;
}

export function liveHash(ingredient: string, typed = ""): string {
  const name = typed.trim();
  return `#/live/${encodeURIComponent(ingredient)}${name ? `?typed=${encodeURIComponent(name)}` : ""}`;
}
export function portfolioHash(): string {
  return "#/portfolio";
}

export function papersHash(kind: PaperKind | "" = "", id = ""): string {
  return "#/papers" + (kind ? `/${kind}` : "") + (kind && id ? `/${encodeURIComponent(id)}` : "");
}

export function replayHash(id = ""): string {
  return id ? `#/replay/${encodeURIComponent(id)}` : "#/replay";
}

export const route = $state<{ current: Route }>({ current: { name: "start" } });
/** Display names by drug id, filled when a drug page opens. Until then a page shows the id. */
export const drugNames = $state<Record<string, string>>({});
export const drugName = (id: string) => drugNames[id] ?? id;

/** Evidence modules with no data, by drug id, filled when a drug page opens. */
export const emptyModules = $state<Record<string, readonly string[]>>({});
/** Whether to link to a module. An evidence module stays out until the check shows it has data for this drug. */
export function moduleShown(id: string, module: string): boolean {
  if (!(EVIDENCE_MODULES as readonly string[]).includes(module)) return true;
  return emptyModules[id] ? !emptyModules[id].includes(module) : false;
}

export function syncRoute(): void {
  route.current = parseHash(location.hash);
}

/** Keep the typed target in the URL without adding history entries. */
export function setTarget(target: string): void {
  const r = route.current;
  if (r.name !== "drug") return;
  route.current = { ...r, target };
  history.replaceState(history.state, "", drugHash(r.id, r.module, target));
}

// ---- one-shot destination focus after an intentional Overview drill-down ----
type OverviewFocus = { id: string; module: string };
let overviewFocus: OverviewFocus | null = null;

export function armOverviewFocus(id: string, module: string): void {
  overviewFocus = { id, module };
}

export function consumeOverviewFocus(id: string, module: string): boolean {
  const pending = overviewFocus;
  if (pending === null) return false;
  overviewFocus = null;
  if (pending.id !== id || pending.module !== module) return false;
  // Mark this destination entry as opened from that Overview entry, so its inline back link can return to it.
  history.replaceState({ ...history.state, ovFrom: id }, "", location.href);
  return true;
}

/** An inline back link uses browser Back (not a new entry) when this destination was opened from that Overview entry. */
export function returnToOverview(event: MouseEvent, id: string): void {
  if (event.defaultPrevented) return;
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (history.state?.ovFrom !== id) return;
  event.preventDefault();
  history.back();
}

// ---- evidence drawer: Esc and Close return focus to the citation that opened it ----
let lastFocus: HTMLElement | null = null;

export function openCite(citation: DrawerCite, opener: HTMLElement, asOf: string | null = null): void {
  lastFocus = opener;
  ui.drawerAsOf = asOf;
  ui.drawer = citation;
}

export function closeCite(): void {
  ui.drawer = null;
  ui.drawerAsOf = null;
  lastFocus?.focus();
  lastFocus = null;
}

// ---- research evidence drawer: same contract as the evidence drawer, with a source and a receipt ----
let lastResearchFocus: HTMLElement | null = null;

export function openResearchTrace(target: ResearchDrawer, opener: HTMLElement): void {
  lastResearchFocus = opener;
  ui.researchDrawer = target;
}

export function closeResearchTrace(): void {
  if (ui.researchDrawer === null) return;
  ui.researchDrawer = null;
  lastResearchFocus?.focus();
  lastResearchFocus = null;
}
