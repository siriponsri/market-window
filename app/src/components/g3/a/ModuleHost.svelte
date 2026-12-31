<script lang="ts" module>
  import type { ActionResult, LocalAction, ModuleView } from "../../../lib/g3/index.ts";

  /** What every registered G3 view receives. Views hold no queries, calculations or storage. */
  export type ViewModel =
    | { status: "loading" }
    | { status: "ready"; view: ModuleView }
    | { status: "unavailable"; reason: "no-reader" | "failed"; message: string };
  export type ActionCallback = (action: LocalAction) => Promise<ActionResult>;
  export interface ViewProps {
    model: ViewModel;
    lang: "en" | "th";
    drugId: string;
    target: string;
    onaction: ActionCallback;
    /** view-props 1.1.0: the territory requested, and the verified scope of the loaded view. */
    territory?: string;
    evidenceCutoff?: string;
    release?: string;
    /** Ask the host to re-read at another sidecar evidence date. Omit the date for the current evidence. */
    onscope?: (next: { evidenceCutoff?: string }) => void;
  }
</script>

<script lang="ts">
  import type { Component } from "svelte";
  import type { Backend } from "../../../lib/backend.ts";
  import { EVIDENCE_MODULES, type G3Api, type ModuleQuery, type ModuleViewScope } from "../../../lib/g3/index.ts";
  import { defaultModuleTerritory, moduleViewScope } from "../../../lib/g3/a/registry.ts";
  import type { PackSummary } from "../../../lib/view.ts";
  import { drugNames, G3_SLUGS, tr, ui, type G3Slug } from "../../../lib/state.svelte.ts";
  import type { Key } from "../../../lib/i18n.ts";
  import MissingView from "./MissingView.svelte";
  import EmptyView from "./EmptyView.svelte";

  // Views register by file name. A view for slug `market` is any components/g3/{a,b,c}/Market.svelte
  // (the lower-cased file name must equal the slug). Nothing imports a sibling view directly, so a
  // lane that is not built yet shows the missing-view state instead of breaking the build.
  const loaders = import.meta.glob(["/src/components/g3/{a,b,c}/*.svelte", "!/src/components/g3/a/ModuleHost.svelte", "!/src/components/g3/a/MissingView.svelte"]) as Record<string, () => Promise<{ default: Component<any> }>>;

  const NAMES: Record<G3Slug, Key> = {
    market: "modMarket",
    scout: "modScout",
    competitor: "modCompetitor",
    scientific: "modScientific",
    regulatory: "modRegulatory",
    patent: "modPatent",
    fto: "modFto",
    studio: "modStudio",
    portfolio: "navPortfolio",
  };

  let { slug, drugId = "", target = "", backend, summary }: { slug: G3Slug; drugId?: string; target?: string; backend: Backend; summary: PackSummary } = $props();

  // The reader is the one production path. The Backend is expected to expose `g3: G3Api` (request to MW-G3A-BE);
  // until it does, every view shows a bilingual unavailable state and no number.
  const api = $derived((backend as Backend & { g3?: G3Api }).g3);

  let model = $state<ViewModel>({ status: "loading" });
  let evidenceCutoff = $state<string | undefined>(undefined);
  let query = $state<ModuleQuery | null>(null);
  let readSeq = 0;
  async function read() {
    const mine = ++readSeq;
    if (!api) {
      model = { status: "unavailable", reason: "no-reader", message: "" };
      return;
    }
    model = { status: "loading" };
    try {
      const asked: ModuleQuery = {
        drugId: drugId || undefined,
        module: slug,
        territory: defaultModuleTerritory(slug),
        release: summary.release_id,
        cutoff: summary.cutoff,
        ...(evidenceCutoff ? { evidenceCutoff } : {}),
        horizon: 24,
      };
      const view = await api.readModule(asked);
      if (slug === "fto" && !drugId) await nameDrugs(asked, view);
      if (mine === readSeq) {
        query = asked;
        model = { status: "ready", view };
      }
    } catch (error) {
      if (mine === readSeq) model = { status: "unavailable", reason: "failed", message: error instanceof Error ? error.message : String(error) };
    }
  }

  /** The FTO list names many drugs at once. The ranked roster carries their names; without it the list shows codes. */
  async function nameDrugs(asked: ModuleQuery, view: ModuleView) {
    if (!api || !view.rows.some((row) => row.drugId && !drugNames[String(row.drugId)])) return;
    try {
      const roster = await api.readModule({ ...asked, module: "scout", territory: defaultModuleTerritory("scout"), evidenceCutoff: undefined });
      for (const row of roster.rows) if (row.displayName) drugNames[row.id] = String(row.displayName);
    } catch { /* The codes stay. */ }
  }

  // A new view or drug starts from the current evidence again.
  let scopeKey = "";
  $effect(() => {
    const key = slug + "|" + drugId;
    if (key !== scopeKey) {
      scopeKey = key;
      evidenceCutoff = undefined;
    }
    void evidenceCutoff;
    void read();
  });

  const onscope = (next: { evidenceCutoff?: string }) => {
    evidenceCutoff = next.evidenceCutoff || undefined;
  };

  // The verified scope comes from the resolved request and the loaded view, never from the page.
  const scope = $derived<ModuleViewScope>(
    query && model.status === "ready" ? moduleViewScope(summary.kind, query, model.view) : { territory: defaultModuleTerritory(slug) },
  );

  const onaction: ActionCallback = async (action) => {
    if (!api) return { ok: false, errors: [{ code: "no-reader", field: "", rowId: "", message: "No G3 reader is installed." }] };
    const result = await api.runLocalAction(action);
    // An FTO row that changed in another window is read again, so the next try works on the latest record.
    if (result.ok || (slug === "fto" && result.errors.some((error) => ["revision", "rowId"].includes(error.field)))) await read();
    return result;
  };

  function pathFor(wanted: string): string | undefined {
    if (!(G3_SLUGS as readonly string[]).includes(wanted)) return undefined;
    return Object.keys(loaders)
      .sort()
      .find((path) => path.split("/").pop()!.replace(/\.svelte$/, "").toLowerCase() === wanted);
  }

  type Load = { status: "loading" } | { status: "ready"; view: Component<any> } | { status: "missing" } | { status: "error"; message: string };
  let loaded = $state<Load>({ status: "loading" });
  let seq = 0;

  $effect(() => {
    const mine = ++seq;
    const path = pathFor(slug);
    if (!path) {
      loaded = { status: "missing" };
      return;
    }
    loaded = { status: "loading" };
    loaders[path]()
      .then((mod) => {
        if (mine === seq) loaded = { status: "ready", view: mod.default };
      })
      .catch((error) => {
        if (mine === seq) loaded = { status: "error", message: error instanceof Error ? error.message : String(error) };
      });
  });

  // An old link can still reach a page the menu hides. An earlier evidence date chosen on the page keeps its own view.
  const noData = $derived(Boolean(drugId) && (EVIDENCE_MODULES as readonly string[]).includes(slug) && !evidenceCutoff &&
    model.status === "ready" && model.view.status === "unavailable");

  const name = $derived(tr(NAMES[slug]));
  const back = $derived(drugId ? `#/drug/${encodeURIComponent(drugId)}${target ? `?target=${target}` : ""}` : "#/");
  const backLabel = $derived(drugId ? tr("backToOverview") : tr("backToSearch"));
</script>

{#if loaded.status === "loading"}
  <div class="state" role="status"><h2>{tr("loading")}</h2></div>
{:else if loaded.status === "missing"}
  <MissingView {name} {slug} {back} {backLabel} {drugId} />
{:else if loaded.status === "error"}
  <div class="state" role="alert"><h2>{tr("packError")}</h2><p><code>{loaded.message}</code></p></div>
{:else if noData}
  <EmptyView {name} {slug} {back} {drugId} liveName={summary.kind === "track_a" ? drugNames[drugId] : undefined} />
{:else}
  {@const View = loaded.view}
  <View {model} lang={ui.lang} {drugId} {target} {onaction} {onscope} territory={scope.territory} evidenceCutoff={scope.evidenceCutoff} release={scope.release} />
{/if}
