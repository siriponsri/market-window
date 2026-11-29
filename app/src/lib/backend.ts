// One interface, two implementations. The web build verifies and reads the pack in the browser.
// The desktop build asks the Rust command layer, which uses crates/mw-pack. Both return the same JSON.
import { invoke } from "@tauri-apps/api/core";
import pins from "../../pins.json";
import { openPack, openReplayPack, revealReplay, PackError, type Pack, type ReadFile, type ReplayPack, type ReplayReveal } from "./packReader.ts";
import { summarize, type PackSummary } from "./view.ts";
import {
  buildNamedDossier, buildReplayCase, buildReplayReveal, listReplayCases, searchNamedDrugs,
  type DossierView, type SearchResult, type ReplayListView, type ReplayCaseView, type ReplayRevealView,
} from "./commandViews.ts";

export interface Backend {
  readonly kind: "web" | "desktop";
  summary(): Promise<PackSummary>;
  search(query: string): Promise<SearchResult>;
  dossier(drugId: string): Promise<DossierView | null>;
  replayCases(): Promise<ReplayListView>;
  replayCase(caseId: string): Promise<ReplayCaseView | null>;
  replayReveal(caseId: string): Promise<ReplayRevealView>;
  reveal(caseId: string): Promise<ReplayRevealView>;
}

export type { DossierView, SearchResult, SearchHit, ReplayListView, ReplayCaseView, ReplayRevealView } from "./commandViews.ts";
export type { ReplayReveal };

const fetchReader = (folder: string): ReadFile => async (name, maxBytes) => {
  const response = await fetch(new URL(`${folder}/${name}`, document.baseURI), { cache: "no-cache" });
  if (!response.ok || !response.body) throw new PackError(`Could not load ${name} (HTTP ${response.status})`);
  const reader = response.body.getReader();
  const bytes = new Uint8Array(maxBytes);
  let offset = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return bytes.subarray(0, offset);
      if (offset + value.length > maxBytes) {
        await reader.cancel();
        throw new PackError(`File exceeds size limit: ${name}`);
      }
      bytes.set(value, offset);
      offset += value.length;
    }
  } finally {
    reader.releaseLock();
  }
};

function retryable<T>(open: () => Promise<T>): () => Promise<T> {
  let opening: Promise<T> | null = null;
  return () => {
    opening ??= open().catch((error) => {
      opening = null;
      throw error;
    });
    return opening;
  };
}

function webBackend(
  read: ReadFile = fetchReader("pack"),
  readReplay: ReadFile = fetchReader("replay/default"),
  readReveal: ReadFile = fetchReader("replay/reveals"),
): Backend {
  const open = retryable<Pack>(() => openPack(read, Object.values(pins.packs)));
  const replay = retryable<ReplayPack>(() => openReplayPack(readReplay, [pins.packs["historical-replay-v1"]]));
  const reveal = async (caseId: string) => {
    const revealPins: Record<string, string> = pins.reveals;
    if (!Object.hasOwn(revealPins, caseId)) throw new PackError("Unknown replay identity");
    const pack = await replay();
    const verified = await revealReplay(pack, readReveal, revealPins[caseId], caseId, pack.metadata.horizons[0].months);
    return buildReplayReveal(pack, verified);
  };
  return {
    kind: "web",
    summary: async () => summarize(await open()),
    search: async (query) => searchNamedDrugs(await open(), query),
    dossier: async (drugId) => buildNamedDossier(await open(), drugId),
    replayCases: async () => listReplayCases(await replay()),
    replayCase: async (caseId) => buildReplayCase(await replay(), caseId),
    replayReveal: reveal,
    reveal,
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
  const reveal = (caseId: string) => call<ReplayRevealView>("reveal_replay_case", { caseId });
  return {
    kind: "desktop",
    summary: () => call<PackSummary>("pack_summary"),
    search: (query) => call<SearchResult>("search_drugs", { query }),
    dossier: (drugId) => call<DossierView | null>("get_dossier", { drugId }),
    replayCases: () => call<ReplayListView>("list_replay_cases"),
    replayCase: (caseId) => call<ReplayCaseView | null>("open_replay_case", { caseId }),
    replayReveal: reveal,
    reveal,
  };
}

export const isDesktop = (): boolean => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export function createBackend(): Backend {
  return isDesktop() ? desktopBackend() : webBackend();
}

export { webBackend };
