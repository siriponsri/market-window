// One interface, two implementations. The web build verifies and reads the pack in the browser.
// The desktop build asks the Rust command layer, which uses crates/mw-pack. Both return the same JSON.
import { invoke } from "@tauri-apps/api/core";
import pins from "../../pins.json";
import type { Pane, ResearchApi } from "./research/index.ts";
import { emptyResearchPane, MissingResearchPack, readResearch } from "./research/reader.ts";
import { G3_VERSION, FTO_DISCLAIMER, type ActionResult, type Edition, type G3Api,
  type LaneAdapter, type LaneContext, type LocalRecords, type ModuleQuery, type ModuleView } from "./g3/index.ts";
import { makeLaneA, storageRecords, type LaneABase } from "./g3/a/index.ts";
import { checkScope, currentEvidence, effectiveCutoff, laneOf, MissingSidecar, openSidecar } from "./g3/a/registry.ts";
import { failure } from "./g3/a/portfolio.ts";
import { object } from "./g3/a/calculate.ts";
import { openPack, openReplayPack, revealReplay, PackError, type Pack, type ReadFile, type ReplayPack, type ReplayReveal } from "./packReader.ts";
import { summarize, type PackSummary } from "./view.ts";
import {
  buildG3Base, buildNamedDossier, buildReplayCase, buildReplayReveal, listReplayCases, searchNamedDrugs,
  type DossierView, type SearchResult, type ReplayListView, type ReplayCaseView, type ReplayRevealView,
} from "./commandViews.ts";

export interface Backend {
  readonly kind: "web" | "desktop";
  readonly g3: G3Api;
  readonly research: ResearchApi;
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

const fetchReader = (folder: string, optional = false): ReadFile => async (name, maxBytes) => {
  const response = await fetch(new URL(`${folder}/${name}`, document.baseURI), { cache: "no-cache" });
  if (optional && name === "manifest.json" && (response.status === 404 || response.status === 410)) {
    throw new MissingSidecar();
  }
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

const adapters = () => {
  try {
    return import.meta.glob<{ adapter: LaneAdapter }>("./g3/{b,c}/index.ts");
  } catch {
    return {};
  }
};

function g3Backend(options: {
  summary(): Promise<PackSummary>;
  base(query: ModuleQuery): Promise<LaneABase>;
  sidecar(query: ModuleQuery, edition: Edition): Promise<LaneContext | null>;
  calculate?(method: "studio" | "preference", input: unknown): Promise<ActionResult>;
  storage?: (lane: string) => LocalRecords;
  nativeRead?(query: ModuleQuery, records: Record<string, unknown>): Promise<ModuleView>;
  nativeAction?(query: ModuleQuery, action: Parameters<G3Api["runLocalAction"]>[0], records: Record<string, unknown>):
    Promise<{ result: ActionResult; records: Record<string, unknown> }>;

}): G3Api {
  const currentQuery = async (module: ModuleQuery["module"]): Promise<ModuleQuery> => {
    const summary = await options.summary();
    return { module, release: summary.release_id, cutoff: summary.cutoff, horizon: 24, territory: "TH" };
  };
  const storage = options.storage ?? ((lane) => storageRecords(() => window.localStorage, lane));
  const shared = adapters();
  const activeQueries = new Map<ModuleQuery["module"], ModuleQuery>();
  const a = makeLaneA({
    base: options.base, currentQuery, records: storage("a"), calculate: options.calculate,
    sidecar: (query, base) => options.sidecar(query, base.edition),
  });
  const empty = (query: ModuleQuery, edition: Edition, status: ModuleView["status"]): ModuleView => ({
    version: G3_VERSION, module: query.module, edition, status, rows: [], sources: [], units: {},
    openTasks: [{ id: "sidecar/" + query.module, label: "Open a compatible verified sidecar edition." }],
    ...(query.module === "fto" ? { disclaimer: FTO_DISCLAIMER } : {}),
  });
  const scope = async (query: ModuleQuery) => {
    const summary = await options.summary();
    const edition = { id: summary.release_id, asOf: summary.cutoff, baseDigest: summary.manifest_sha256 };
    const current = currentEvidence(summary.kind, query);
    checkScope(edition, summary.release_version, query, current);
    return { edition, current };
  };

  let localQueue: Promise<unknown> = Promise.resolve();
  return {
    async readModule(query) {
      const { edition, current } = await scope(query);
      const lane = laneOf(query.module)!;
      if (lane === "a") return a.readModule(query);
      activeQueries.delete(query.module);
      if (options.nativeRead) {
        const result = await options.nativeRead(query, object(storage(lane).get("native-records")));
        if (result.status === "available" || result.status === "partial") activeQueries.set(query.module, query);
        return result;
      }
      const load = shared["./g3/" + lane + "/index.ts"];
      try {
        const context = await options.sidecar(query, edition);
        if (!context || !load) return empty(query, edition, "unavailable");
        const { adapter } = await load();
        const cutoff = effectiveCutoff(current, query, context.edition);
        const result = await adapter.readModule({ ...query, cutoff }, context, storage(lane));
        activeQueries.set(query.module, query);
        return result;
      } catch {
        return empty(query, edition, "incompatible");
      }
    },
    runLocalAction(action) {
      const run = async (): Promise<ActionResult> => {
        const lane = laneOf(action.module);
        try {
          if (lane === "a") return await a.runLocalAction(action);
          const query = activeQueries.get(action.module);
          if (query && lane && options.nativeAction) {
            const records = storage(lane);
            const reply = await options.nativeAction(query, action, object(records.get("native-records")));
            if (reply.result.ok) records.set("native-records", reply.records);
            return reply.result;
          }
          const load = lane && shared["./g3/" + lane + "/index.ts"];
          if (query && load && lane) {
            const { edition, current } = await scope(query);
            const context = await options.sidecar(query, edition);
            if (context) {
              const { adapter } = await load();
              const records = storage(lane);
              const cutoff = effectiveCutoff(current, query, context.edition);
              const before = await adapter.readModule({ ...query, cutoff }, context, records);
              let scopedAction = action;
              const rowId = object(action.payload).rowId;
              if (lane === "c" && (typeof rowId !== "string" || !before.rows.some((row) => row.id === rowId))) {
                return failure("rowId", typeof rowId === "string" ? rowId : "", "out_of_scope", "Choose a row from the current projection.");
              }
              if (lane === "b" && action.action === "exportReferral") {
                const payload = object(action.payload);
                const releases = [query.release, context.edition.id, context.edition.baseDigest];
                if (payload.drugId !== query.drugId || payload.territory !== query.territory ||
                    (payload.cutoff !== cutoff && payload.cutoff !== query.cutoff) ||
                    typeof payload.release !== "string" || !releases.includes(payload.release)) {
                  return failure("payload", "", "out_of_scope", "Use the current regulatory projection.");
                }
                scopedAction = { ...action, payload: { drugId: query.drugId, territory: query.territory,
                  cutoff, release: context.edition.id } };
              }
              const scoped = lane === "c" && cutoff < context.edition.asOf
                ? { ...context, edition: { ...context.edition, asOf: cutoff } } : context;
              if (adapter.runLocalAction) return await adapter.runLocalAction(scopedAction, scoped, records);
            }
          }
          return failure("action", "", "unavailable", "Open a verified module before running a local action.");
        } catch {
          return failure("action", "", "local_action_failed", "The local action could not be completed.");
        }
      };
      const result = localQueue.then(run);
      localQueue = result;
      return result;
    },
  };
}

function webBackend(
  read: ReadFile = fetchReader("pack"),
  readReplay: ReadFile = fetchReader("replay/default"),
  readReveal: ReadFile = fetchReader("replay/reveals"),
  readG3: ReadFile = fetchReader("g3/" + pins.g3, true),
  storage?: (lane: string) => LocalRecords,
  readResearchPack: ReadFile = async (name, cap) => {
    try {
      return await fetchReader("research/" + pins.research, true)(name, cap);
    } catch (error) {
      if (error instanceof MissingSidecar) throw new MissingResearchPack();
      throw error;
    }
  },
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
  const summary = async () => summarize(await open());
  const sidecar: Parameters<typeof g3Backend>[0]["sidecar"] = async (query, edition) => {
    const pack = await open();
    return openSidecar(readG3, pins.g3, laneOf(query.module)!, edition,
      currentEvidence(pack.metadata.kind, query) ? query.evidenceCutoff : query.cutoff);
  };
  return {
    kind: "web",
    summary,
    research: {
      async read(query) {
        try {
          return await readResearch(readResearchPack, pins.research, query, (await summary()).manifest_sha256);
        } catch {
          return emptyResearchPane("incompatible");
        }
      },
    },
    g3: g3Backend({ summary, base: async (query) => buildG3Base(await open(), query), sidecar, storage }),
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
  const summary = () => call<PackSummary>("pack_summary");
  return {
    kind: "desktop",
    summary,
    research: { read: (query) => call<Pane>("research_read", { query }) },
    g3: g3Backend({
      summary, base: (query) => call<LaneABase>("g3_base", { query }),
      sidecar: (query) => call<LaneContext | null>("g3_sidecar", { query }),
      calculate: (method, input) => call<ActionResult>("g3_calculate", { method, input }),
      nativeRead: (query, records) => call("g3_read", { query, records }),
      nativeAction: (query, action, records) => call("g3_action", { query, action, records }),
    }),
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
