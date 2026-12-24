/** The prepared PDF files that the public site serves next to the app. */
import pins from "../../pins.json";
import { isDesktop } from "./backend.ts";

export type DocKind = "dossier" | "fto" | "portfolio";
export type DocLang = "th" | "en";
export interface DocFile { href: string; bytes: number }
/** `files` maps "kind|drug id or horizon|language" to [path, bytes]. `g3` names the evidence the files were made from. */
export interface DocIndex { g3: string; files: Record<string, [string, number]> }

export const DOCUMENTS_SITE = "https://market-window.srihangpiboon-siri.workers.dev/app/";
const ROOT = "/documents/";

/** An index from other evidence is refused, because its files could disagree with the page. */
export function readIndex(value: unknown, evidence: string): DocIndex | null {
  const index = value as Partial<DocIndex> | null;
  return index && index.g3 === evidence && index.files && typeof index.files === "object" ? (index as DocIndex) : null;
}

export function fileFor(index: DocIndex, kind: DocKind, subject: string, lang: DocLang): DocFile | null {
  const entry = index.files[`${kind}|${subject}|${lang}`];
  if (!Array.isArray(entry) || !/^[a-z]+\/[a-z0-9-]+\.pdf$/.test(entry[0]) || !(entry[1] > 0)) return null;
  return { href: ROOT + entry[0], bytes: entry[1] };
}

let loading: Promise<DocIndex | null> | undefined;
/** Null when this copy of the app has no documents. The page then shows no download at all. */
export function documentIndex(): Promise<DocIndex | null> {
  if (isDesktop()) return Promise.resolve(null);
  return (loading ??= fetch(ROOT + "app.json")
    .then((response) => (response.ok ? response.json() : null))
    .then((value) => readIndex(value, pins.g3))
    .catch(() => null));
}
