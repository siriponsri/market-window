// One interface, two implementations. The web build verifies and reads the pack in the browser.
// The desktop build asks the Rust command layer, which uses crates/mw-pack. Both return the same JSON.
import { invoke } from "@tauri-apps/api/core";
import pins from "../../pins.json";
import { RESEARCH_EDITION_AS_OF, type Pane, type ResearchApi } from "./research/index.ts";
import { emptyResearchPane, MissingResearchPack, readResearch } from "./research/reader.ts";
import { emptyWorkflowRecords, projectWorkflow, runWorkflow, type WorkflowAction, type WorkflowQuery,
  type WorkflowRecords, type WorkflowView } from "./workflow/integration.ts";
import { EVIDENCE_MODULES, G3_VERSION, PAGE_INDEX, FTO_DISCLAIMER, type ActionResult, type Edition, type G3Api,
  type LaneAdapter, type LaneContext, type LocalRecords, type ModuleQuery, type ModuleView } from "./g3/index.ts";
import { makeLaneA, storageRecords, type LaneABase } from "./g3/a/index.ts";
import { checkScope, currentEvidence, defaultModuleTerritory, effectiveCutoff, laneOf, MissingSidecar, openSidecar } from "./g3/a/registry.ts";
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
  readonly workflow: WorkflowApi;
  summary(): Promise<PackSummary>;
  search(query: string): Promise<SearchResult>;
  dossier(drugId: string): Promise<DossierView | null>;
  dossier(query: WorkflowQuery): Promise<WorkflowDossierView | null>;
  replayCases(): Promise<ReplayListView>;
  replayCase(caseId: string): Promise<ReplayCaseView | null>;
  replayReveal(caseId: string): Promise<ReplayRevealView>;
  reveal(caseId: string): Promise<ReplayRevealView>;
}

export type { DossierView, SearchResult, SearchHit, ReplayListView, ReplayCaseView, ReplayRevealView } from "./commandViews.ts";
export type { ReplayReveal };
export { RESEARCH_EDITION_AS_OF };
export type { WorkflowAction, WorkflowQuery, WorkflowView };
export type WorkflowDossierView = Pick<WorkflowView, "header" | "sourceBinding" | "missingOwners" | "provenance" | "blocker" | "traces">;

interface WorkflowApi {
  read(query: WorkflowQuery): Promise<WorkflowView | null>;
  runLocalAction(query: WorkflowQuery, action: WorkflowAction): Promise<ActionResult>;
}

function dossierBackend(workflow: WorkflowApi, drug: (id: string) => Promise<DossierView | null>): Backend["dossier"] {
  function dossier(id: string): Promise<DossierView | null>;
  function dossier(query: WorkflowQuery): Promise<WorkflowDossierView | null>;
  async function dossier(input: string | WorkflowQuery): Promise<DossierView | WorkflowDossierView | null> {
    if (typeof input === "string") return drug(input);
    const view = await workflow.read(input);
    if (!view) return null;
    const { header, sourceBinding, missingOwners, provenance, blocker, traces } = view;
    return { header, sourceBinding, missingOwners, provenance, blocker, traces };
  }
  return dossier;
}

const fetchReader = (folder: string, optional = false): ReadFile => async (name, maxBytes) => {
  const response = await fetch(new URL(`${folder}/${name}`, document.baseURI), {
    cache: "no-cache", ...(optional && name === "manifest.json" ? { headers: { Accept: "application/json" } } : {}),
  });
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

const workflowParts = {
  studio: ["bounds", "annual", "publishedScenarios", "memo", "memoVersions", "historicalMemo", "blocker"],
  portfolio: ["queue"],
  market: ["bounds", "annual", "publishedScenarios"],
  regulatory: ["filing", "handoff"],
  patent: ["search", "handoff"],
  fto: ["search", "handoff", "queue", "returns", "blocker"],
} as const satisfies Partial<Record<ModuleQuery["module"], readonly (keyof WorkflowView)[]>>;

function selectedWorkflow(query: ModuleQuery): WorkflowQuery | undefined {
  if (!Object.hasOwn(workflowParts, query.module) || !query.workflow ||
      (query.drugId !== undefined && query.drugId !== query.workflow.caseId) ||
      !["TH", "ALL"].includes(query.territory)) return undefined;
  return query.workflow;
}

function workflowBackend(storage: (lane: string) => LocalRecords, dispatch: (
  query: WorkflowQuery, records: WorkflowRecords, action: WorkflowAction | null, now: string,
) => Promise<WorkflowView | null | { ok: true; data: unknown; records: WorkflowRecords } | { ok: false; code: string }>): WorkflowApi {
  let writes: Promise<unknown> = Promise.resolve();
  const records = (query: WorkflowQuery) => {
    const store = storage("workflow");
    const key = `case/${query.caseId}`;
    const snapshot = () => (store.get(key) as WorkflowRecords | null) ?? emptyWorkflowRecords();
    return { store, key, snapshot };
  };
  return {
    async read(query) {
      try {
        return await dispatch(query, records(query).snapshot(), null, "") as WorkflowView | null;
      } catch {
        return null;
      }
    },
    runLocalAction(query, action) {
      const run = async (): Promise<ActionResult> => {
        try {
          const { store, key, snapshot } = records(query);
          const result = await dispatch(query, snapshot(), action, new Date().toISOString());
          if (result && "ok" in result) {
            if (!result.ok) return failure("action", "", result.code, "The workflow action was withheld.");
            store.set(key, result.records);
            return { ok: true, data: result.data };
          }
        } catch {
          return failure("action", "", "local_action_failed", "The local workflow action could not be completed.");
        }
        return failure("action", "", "unavailable", "Open a verified workflow case.");
      };
      const result = writes.then(() => typeof navigator !== "undefined" && navigator.locks
        ? navigator.locks.request("market-window:workflow:" + query.caseId, run) : run())
        .catch(() => failure("action", "", "local_action_failed", "The local workflow action could not be completed."));
      writes = result;
      return result;
    },
  };
}

function g3Backend(options: {
  summary(): Promise<PackSummary>;
  base(query: ModuleQuery): Promise<LaneABase>;
  sidecar(query: ModuleQuery, edition: Edition): Promise<LaneContext | null>;
  workflow: WorkflowApi;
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
  const activeWorkflows = new Map<ModuleQuery["module"], WorkflowQuery>();
  const requestedWorkflows = new Map<ModuleQuery["module"], ModuleQuery>();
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
  const decorate = async (query: ModuleQuery, view: ModuleView): Promise<ModuleView> => {
    const selected = selectedWorkflow(query);
    if (!selected) return view;
    const workflow = await options.workflow.read(selected);
    if (!workflow) return { ...view, workflow: null };
    if (requestedWorkflows.get(query.module) === query) activeWorkflows.set(query.module, selected);
    const keys = workflowParts[query.module as keyof typeof workflowParts];
    return { ...view, workflow: {
      provenance: workflow.provenance, header: workflow.header, sourceBinding: workflow.sourceBinding,
      missingOwners: workflow.missingOwners, traces: workflow.traces,
      ...Object.fromEntries(keys.map((key) => [key, workflow[key]])),
    } };
  };
  /** Read lane B or C without changing which query the page's local actions apply to. */
  const laneView = async (query: ModuleQuery): Promise<{ view: ModuleView; active: boolean }> => {
    const { edition, current } = await scope(query);
    const lane = laneOf(query.module)!;
    if (options.nativeRead) {
      const view = await options.nativeRead(query, object(storage(lane).get("native-records")));
      return { view, active: view.status === "available" || view.status === "partial" };
    }
    const load = shared["./g3/" + lane + "/index.ts"];
    try {
      const context = await options.sidecar(query, edition);
      if (!context || !load) return { view: empty(query, edition, "unavailable"), active: false };
      const { adapter } = await load();
      const cutoff = effectiveCutoff(current, query, context.edition);
      return { view: await adapter.readModule({ ...query, cutoff }, context, storage(lane)), active: true };
    } catch {
      return { view: empty(query, edition, "incompatible"), active: false };
    }
  };
  return {
    async readModule(query) {
      requestedWorkflows.set(query.module, query);
      activeWorkflows.delete(query.module);
      activeQueries.delete(query.module);
      if (laneOf(query.module) === "a") {
        await scope(query);
        return decorate(query, await a.readModule(query));
      }
      const { view, active } = await laneView(query);
      if (active) activeQueries.set(query.module, query);
      return decorate(query, view);
    },
    async emptyModules(drugId) {
      const views = await Promise.all(EVIDENCE_MODULES.map(async (module) =>
        laneView({ ...await currentQuery(module), drugId, territory: defaultModuleTerritory(module) })));
      return EVIDENCE_MODULES.filter((_, i) => views[i].view.status === "unavailable");
    },
    runLocalAction(action) {
      const run = async (): Promise<ActionResult> => {
        const lane = laneOf(action.module);
        try {
          if (action.action.startsWith("workflow")) {
            const selected = activeWorkflows.get(action.module);
            const allowed = action.action === "workflowReturn" ? action.module === "fto"
              : action.action === "workflowReorder" ? ["fto", "portfolio"].includes(action.module)
              : action.action === "workflowReferral" ? action.module === "regulatory"
              : action.module === "studio";
            if (selected && allowed) return options.workflow.runLocalAction(selected, action as WorkflowAction);
            return failure("action", "", "out_of_scope", "Open the current case in the workflow module.");
          }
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
  readPages: ReadFile = fetchReader("."),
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
  const workflow = workflowBackend(storage ?? ((lane) => storageRecords(() => window.localStorage, lane)),
    async (query, records, action, now) => {
      const baseDigest = (await summary()).manifest_sha256;
      const pane = await readResearch(readResearchPack, pins.research, {
        baseDigest, asOf: query.asOf ?? RESEARCH_EDITION_AS_OF, binding: null,
      }, baseDigest, query.caseId);
      return action ? runWorkflow(pane, pins.research, query, records, action, now)
        : (await projectWorkflow(pane, pins.research, query, records))?.view ?? null;
    });
  // The sidecar is pinned by digest, so one verified read per lane and evidence date serves every module.
  const lanes = new Map<string, () => Promise<LaneContext | null>>();
  const sidecar: Parameters<typeof g3Backend>[0]["sidecar"] = async (query, edition) => {
    const pack = await open();
    const lane = laneOf(query.module)!;
    const cutoff = currentEvidence(pack.metadata.kind, query) ? query.evidenceCutoff : query.cutoff;
    const key = [lane, edition.baseDigest, cutoff].join("|");
    if (!lanes.has(key)) lanes.set(key, retryable(() => openSidecar(readG3, pins.g3, lane, edition, cutoff)));
    return lanes.get(key)!();
  };
  const g3 = g3Backend({ summary, base: async (query) => buildG3Base(await open(), query), sidecar, storage, workflow });
  // The index saves reading every evidence file for the page links. Without a match, the files decide.
  const pages = retryable(async () => {
    const index = JSON.parse(new TextDecoder().decode(await readPages(PAGE_INDEX, 262144))) as
      { pack: string; g3: string; modules: string[]; shown: Record<string, string> };
    if (index.pack !== (await summary()).manifest_sha256 || index.g3 !== pins.g3 ||
        index.modules.join() !== EVIDENCE_MODULES.join()) throw new PackError("Page index belongs to other data");
    return index.shown;
  });
  return {
    kind: "web",
    summary,
    workflow,
    research: {
      async read(query) {
        try {
          return await readResearch(readResearchPack, pins.research, query, (await summary()).manifest_sha256);
        } catch {
          return emptyResearchPane("incompatible");
        }
      },
    },
    g3: { ...g3, async emptyModules(drugId) {
      const shown = await pages().catch(() => null);
      if (!shown || !Object.hasOwn(shown, drugId)) return g3.emptyModules(drugId);
      return EVIDENCE_MODULES.filter((_, i) => shown[drugId][i] !== "1");
    } },
    search: async (query) => searchNamedDrugs(await open(), query),
    dossier: dossierBackend(workflow, async (drugId) => buildNamedDossier(await open(), drugId)),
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
  const workflow = workflowBackend((lane) => storageRecords(() => window.localStorage, lane),
    (query, records, action, now) => call("workflow_case", { query, records, action, now }));
  return {
    kind: "desktop",
    summary,
    workflow,
    research: { read: (query) => call<Pane>("research_read", { query }) },
    g3: g3Backend({
      summary, workflow, base: (query) => call<LaneABase>("g3_base", { query }),
      sidecar: (query) => call<LaneContext | null>("g3_sidecar", { query }),
      calculate: (method, input) => call<ActionResult>("g3_calculate", { method, input }),
      nativeRead: (query, records) => call("g3_read", { query, records }),
      nativeAction: (query, action, records) => call("g3_action", { query, action, records }),
    }),
    search: (query) => call<SearchResult>("search_drugs", { query }),
    dossier: dossierBackend(workflow, (drugId) => call<DossierView | null>("get_dossier", { drugId })),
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
