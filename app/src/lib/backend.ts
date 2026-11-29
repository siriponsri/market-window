// One interface, two implementations. The web build verifies and reads the pack in the browser.
// The desktop build asks the Rust command layer, which uses crates/mw-pack. Both return the same JSON.
import { invoke } from "@tauri-apps/api/core";
import pins from "../../pins.json";
import { openPack, PackError, type Pack, type ReadFile } from "./packReader.ts";
import { buildDossier, searchDrugs, summarize, type DossierView, type PackSummary, type SearchResult } from "./view.ts";

export interface Backend {
  readonly kind: "web" | "desktop";
  summary(): Promise<PackSummary>;
  search(query: string): Promise<SearchResult>;
  dossier(drugId: string): Promise<DossierView | null>;
}

const fetchReader: ReadFile = async (name) => {
  const response = await fetch(new URL(`pack/${name}`, document.baseURI), { cache: "no-cache" });
  if (!response.ok) throw new PackError(`Could not load ${name} (HTTP ${response.status})`);
  return new Uint8Array(await response.arrayBuffer());
};

function webBackend(read: ReadFile = fetchReader): Backend {
  let opening: Promise<Pack> | null = null;
  const open = (): Promise<Pack> => {
    opening ??= openPack(read, Object.values(pins.packs)).catch((error) => {
      opening = null; // a failed open can be retried
      throw error;
    });
    return opening;
  };
  return {
    kind: "web",
    summary: async () => summarize(await open()),
    search: async (query) => searchDrugs(await open(), query),
    dossier: async (drugId) => buildDossier(await open(), drugId),
  };
}

function desktopBackend(): Backend {
  const call = async <T>(command: string, args?: Record<string, unknown>): Promise<T> => {
    try {
      return await invoke<T>(command, args);
    } catch (error) {
      throw new PackError(String(error));
    }
  };
  return {
    kind: "desktop",
    summary: () => call<PackSummary>("pack_summary"),
    search: (query) => call<SearchResult>("search_drugs", { query }),
    dossier: (drugId) => call<DossierView | null>("get_dossier", { drugId }),
  };
}

export const isDesktop = (): boolean => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export function createBackend(): Backend {
  return isDesktop() ? desktopBackend() : webBackend();
}

export { webBackend };
