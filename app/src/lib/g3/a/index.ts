import { G3_VERSION, type ActionResult, type Edition, type G3Api, type LaneContext, type LocalRecords,
  type LocalAction, type ModuleQuery, type ModuleView, type SourceRef } from "../index.ts";
import { calculateStudio, DEFAULT_WEIGHTS, isDate, object, preference, TIE_RULE, validId,
  type Midrank, type ScenarioInput, type Weights } from "./calculate.ts";
import { failure, parsePortfolio, type Candidate, type ImportRow } from "./portfolio.ts";

export type RankRow = {
  id: string; displayName: string; nativeRank: number; nativeOrder: number;
  native: number; calibrated: number; inclusionProbability: number; midrank: Midrank | null;
  inReleasedQueue: boolean; tieSize: number; source: SourceRef;
};
export interface LaneABase {
  edition: Edition;
  candidates: Candidate[];
  ranks: RankRow[];
  capacity: number;
}
export interface ComponentReview {
  value: 0 | 1 | null;
  scope?: string;
  reviewerRole?: string;
  locator?: string;
  disposition?: "confirmed_match" | "completed_no_match" | "documented_mismatch";
}
export interface PortfolioImportPayload { id: string; csv: string }
export type PortfolioConfirmPayload = { importId: string; rowId: string } & (
  | { resolution: "confirmed"; drugId: string; reason?: string }
  | { resolution: "rejected" | "reopen"; reason?: string }
  | { correctedText: string }
);
export interface ScoutPreferencePayload {
  id?: string;
  drugId?: string;
  query?: Pick<ModuleQuery, "horizon" | "territory" | "release" | "cutoff">;
  weights?: Weights;
  target?: string;
  candidates?: { drugId: string; T?: ComponentReview; F?: ComponentReview }[];
}
export type StudioCalculatePayload = { drugId?: string; save?: boolean } & (
  | { inputs: ScenarioInput }
  | { scenarioId: string; version: number; inputs: Partial<Record<keyof ScenarioInput, unknown>> }
);
export interface StudioCopyPayload {
  drugId?: string;
  scenarioId: string;
  version?: number;
  newId?: string;
}

type Action<Module, Name, Payload> = Omit<LocalAction<Payload>, "module" | "action"> & { module: Module; action: Name };
export type LaneAAction =
  | Action<"portfolio", "import", PortfolioImportPayload>
  | Action<"portfolio", "confirm", PortfolioConfirmPayload>
  | Action<"portfolio", "remove", { importId: string }>
  | Action<"scout", "calculate", ScoutPreferencePayload>
  | Action<"scout", "remove", { id?: string; drugId?: string; territory?: string }>
  | Action<"studio", "calculate", StudioCalculatePayload>
  | Action<"studio", "copy", StudioCopyPayload>
  | Action<"studio", "remove", { id: string; drugId?: string }>;

type StudioRow = {
  inputs: ScenarioInput; calculation: ReturnType<typeof calculateStudio>; draft: boolean;
  copiedFrom?: { id: string; version: number };
};
type ImportBatch = { id: string; baseDigest: string; header: string; rows: ImportRow[] };

function studioRow(row: StudioRow) {
  const calculation = row.calculation;
  const result = calculation.ok ? {
    ...calculation.data, roiState: calculation.data.simpleRoi === null ? "undefined" : "defined",
    breakEvenState: calculation.data.breakEvenStatus,
  } : { status: "blocked", blockReason: calculation.errors[0]?.message };
  return { ...row.inputs, result, draft: row.draft, ...(row.copiedFrom ? { copiedFrom: row.copiedFrom } : {}) };
}

function seedSource(addon: LaneContext | null, member: string, locator: string): SourceRef {
  return { sourceId: "mw-g3-a/" + member, edition: addon!.edition.id,
    sha256: addon!.memberDigests?.[member] ?? "", locator, synthetic: true };
}

const seedReview = (value: 0 | 1 | null, component: "T" | "F"): ComponentReview => ({
  value, scope: component === "T" ? "Fictional Thai procurement search" : "Fictional Thai plant capability",
  reviewerRole: component === "T" ? "Regulatory affairs" : "R&D",
  locator: component === "T" ? "data-pack/thai/fixtures/procurement.json#/records/0" : "data-pack/thai/fixtures/companies.json#/records",
  disposition: value === 1 ? "confirmed_match" : component === "T" ? "completed_no_match" : "documented_mismatch",
});

function scoutProjection(row: RankRow, rosterSize: number, capacity: number, result: ReturnType<typeof preference>, T: unknown, F: unknown) {
  const status = result.ok ? result.data.status : "ineligible";
  return { ...row, drugId: row.id, rank: row.nativeRank, m3: row.calibrated, label: "Model estimate (M3)",
    rosterSize, capacity, W: row.midrank ? row.midrank.numerator / row.midrank.denominator : null,
    wState: row.midrank ? "defined" : "undefined", T, F,
    state: status === "complete" ? "complete" : status === "needs-evidence" ? "needs_evidence" : "no_composite",
    points: result.ok && status === "complete" ? result.data.lower : null,
    lower: result.ok ? result.data.lower : null, upper: result.ok ? result.data.upper : null,
    bounds: result.ok && result.data.lower !== null ? [result.data.lower, result.data.upper] : null,
    locator: row.source.locator,
  };
}

type Options = {
  base(query: ModuleQuery): Promise<LaneABase>;
  sidecar(query: ModuleQuery, base: LaneABase): Promise<LaneContext | null>;
  currentQuery(module: ModuleQuery["module"]): Promise<ModuleQuery>;
  records: LocalRecords;
  calculate?(method: "studio" | "preference", input: unknown): Promise<ActionResult>;
};

export function makeLaneA({ base, sidecar, records, currentQuery, calculate }: Options): Omit<G3Api, "emptyModules"> {
  const list = <T>(key: string): T[] => {
    const value = records.get(key);
    return Array.isArray(value) ? value as T[] : [];
  };
  const seededComponents = (addon: LaneContext | null, id: string) => {
    const cases = object(addon?.members["scout.json"]).examples;
    const item = Array.isArray(cases) ? cases.find((row) => row.drug_id === id && row.id === "confirmed-mismatch") : undefined;
    return item ? { T: seedReview(item.T, "T"), F: seedReview(item.F, "F"), synthetic: true } : {};
  };
  const calibrationRows = (query: ModuleQuery, frozen: LaneABase, addon: LaneContext | null, weights: unknown) => {
    const calibration = object(object(addon?.members["scout.json"]).dossierCalibration);
    if (query.territory !== "TH" || frozen.edition.id !== calibration.baseRelease || query.horizon !== calibration.horizon ||
        query.drugId !== calibration.drugId || !Array.isArray(calibration.cases)) return [];
    const rank = frozen.ranks.find(({ id }) => id === query.drugId);
    if (!rank) return [];
    return calibration.cases.map((scenario, index) => ({
      ...scoutProjection(rank, frozen.ranks.length, frozen.capacity,
        preference(rank.midrank, weights, scenario.T, scenario.F, rank.id), scenario.T, scenario.F),
      id: rank.id + ":" + scenario.id, displayName: rank.displayName + " (" + scenario.label + ")",
      synthetic: true, reason: scenario.label, locator: "scout.json#/dossierCalibration/cases/" + index,
    }));
  };
  const calculateScenario = (input: unknown) => calculate
    ? calculate("studio", input) as Promise<ReturnType<typeof calculateStudio>> : Promise.resolve(calculateStudio(input));

  const context = async (query: ModuleQuery) => {
    const frozen = await base(query);
    let addon: LaneContext | null;
    let sidecarInvalid = false;
    try {
      addon = await sidecar(query, frozen);
    } catch {
      addon = null;
      sidecarInvalid = true;
    }
    const candidates = frozen.candidates.map((item): Candidate => ({ ...item, brands: [...item.brands], presentations: [...item.presentations] }));
    const byId = new Map(candidates.map((item) => [item.id, item]));
    const portfolio = object(addon?.members["portfolio.json"]);
    if (query.module === "portfolio" && query.territory === "TH" && addon) {
      for (const row of Array.isArray(portfolio.presentations) ? portfolio.presentations : []) {
        byId.get(row.drug_id)?.presentations.push({
          form: row.form, route: row.route, strength: String(row.strength_mg) + " mg", salt: row.salt ?? "",
        });
      }
      for (const { name, drugIds } of Array.isArray(portfolio.brandAliases) ? portfolio.brandAliases : []) {
        for (const id of drugIds) byId.get(id)?.brands.push(name);
      }
    }
    return { frozen, addon, candidates, sidecarInvalid };
  };
  const seedScenarios = (query: ModuleQuery, addon: LaneContext | null) => {
    const studio = object(addon?.members["studio.json"]);
    return query.territory === "TH" && (!query.drugId || query.drugId === studio.drugId ||
        (query.release === "fictional-replay" && query.drugId === "FICTIONAL SAMPLE 1"))
      && Array.isArray(studio.scenarios) ? studio.scenarios as ScenarioInput[] : [];
  };

  return {
    async readModule(query): Promise<ModuleView> {
      const { frozen, addon, candidates, sidecarInvalid } = await context(query);
      const view: ModuleView = {
        version: G3_VERSION, module: query.module, status: "available", rows: [], units: {},
        sources: [], openTasks: [], edition: addon?.edition ?? frozen.edition,
      };
      if (sidecarInvalid) {
        view.status = "incompatible";
        view.openTasks.push({ id: "sidecar/a", label: "Open a verified lane A sidecar edition." });
      }
      if (query.module === "portfolio") {
        const names = new Map(candidates.map(({ id, names }) => [id, names[0]]));
        view.rows = list<ImportBatch>("imports").flatMap(({ id, rows, baseDigest }) =>
          rows.map((row) => ({ ...row, importId: id, baseDigest, reasonCode: (
            { unique_exact_identity: "normalized_identity", same_identity_and_presentation: "duplicate_of_row",
              presentation_requires_confirmation: "conflicting_presentation", no_exact_match: "no_match",
              unknown_stable_id: "no_match" } as Record<string, string>)[row.reason] ?? row.reason,
            status: row.status === "invalid" ? "parse_error" : row.status === "conflict" ? "ambiguous"
              : row.status === "rejected" ? "unmatched" : row.status,
            resolution: row.status === "rejected" ? "rejected" : row.reason === "operator_confirmed" ? "confirmed" : "",
            displayName: row.drugId ? names.get(row.drugId) : undefined,
            candidates: row.candidateIds.map((drugId) => ({ drugId, displayName: names.get(drugId) ?? drugId })),
          })));
        return view;
      }
      if (query.module === "studio") {
        const local = list<StudioRow>("scenarios:" + (query.drugId ?? ""));
        const seeds = seedScenarios(query, addon);
        const builtIn = await Promise.all(seeds.map(async (inputs) =>
          ({ ...studioRow({ inputs, draft: false, calculation: await calculateScenario(inputs) }), synthetic: true })));
        const latest = new Map<string, StudioRow>();
        for (const row of local) {
          if ((latest.get(row.inputs.id)?.inputs.version ?? 0) < row.inputs.version) latest.set(row.inputs.id, row);
        }
        view.rows = [...builtIn, ...[...latest.values()].map(studioRow)];
        if (seeds.length) view.sources = [seedSource(addon, "studio.json", "/scenarios")];
        view.units = { revenue: "scenario_currency", contribution: "scenario_currency", netAfterInvestment: "scenario_currency",
          simpleRoi: "fraction", breakEvenUnits: "scenario_unit" };
        if (!sidecarInvalid) view.status = view.rows.length ? "available" : addon ? "partial" : "unavailable";
        return view;
      }
      const { ranks, capacity } = frozen;
      const visible = query.drugId ? ranks.filter(({ id }) => id === query.drugId) : ranks;
      const saved = object(records.get("scout:last:" + query.territory + ":" + (query.drugId ?? "")));
      const savedEdition = object(saved.edition);
      const savedRows = savedEdition.baseDigest === frozen.edition.baseDigest && saved.horizon === query.horizon && Array.isArray(saved.rows)
        ? new Map(saved.rows.map((row) => [row.id, row])) : new Map();
      view.rows = visible.map((row) => {
        const recorded = savedRows.get(row.id);
        const seed = seededComponents(query.territory === "TH" ? addon : null, row.id);
        const T = recorded ? recorded.T : seed.T?.value ?? null;
        const F = recorded ? recorded.F : seed.F?.value ?? null;
        const score = preference(row.midrank, recorded ? saved.weights : DEFAULT_WEIGHTS, T, F, row.id);
        return { ...scoutProjection(row, ranks.length, capacity, score, T, F),
          synthetic: recorded?.synthetic ?? seed.synthetic ?? row.source.synthetic ?? false };
      });
      view.units = { native: "model_score", calibrated: "model_score", W: "percentile_fraction", preference: "points_per_100" };
      const demonstration = calibrationRows(query, frozen, addon, savedRows.size ? saved.weights : DEFAULT_WEIGHTS);
      if (demonstration.length) view.rows = demonstration;
      view.sources = visible.map(({ source }) => source);
      if (demonstration.length) view.sources.push(seedSource(addon, "scout.json", "/dossierCalibration/cases"));
      if (addon && query.territory === "TH" && visible.some(({ id }) => seededComponents(addon, id).synthetic)) {
        view.sources.push(seedSource(addon, "scout.json", "/examples/0"));
      }
      return { ...view, weights: savedRows.size ? saved.weights : DEFAULT_WEIGHTS } as ModuleView;
    },

    async runLocalAction(action) {
      const payload = object(action.payload);
      const module = action.module;
      const rejectAction = () => failure("action", "", "unsupported_action", "Action is unavailable for this module.");
      if (module === "portfolio") {
        const id = payload.id ?? payload.importId;
        if (!validId(id)) return failure("id", "", "invalid_id", "Supply an import ID.");
        const batches = list<ImportBatch>("imports");
        const batch = batches.find((entry) => entry.id === id);
        if (action.action === "remove") {
          records.set("imports", batches.filter((entry) => entry.id !== id));
          return { ok: true, data: { id } };
        }
        if (action.action !== "import" && action.action !== "confirm") return rejectAction();
        const { candidates, frozen } = await context(await currentQuery("portfolio"));
        if (action.action === "import") {
          if (batch) return failure("id", id, "existing_import", "Choose a new ID for this import.");
          if (typeof payload.csv !== "string") return failure("csv", id, "invalid_csv", "Supply UTF-8 CSV text.");
          const result = parsePortfolio(payload.csv, candidates, id);
          if (result.ok) records.set("imports", [...batches, { id, baseDigest: frozen.edition.baseDigest,
            header: payload.csv.split(/\r\n|\r|\n/u, 1)[0], rows: result.data }]);
          return result;
        }
        const rowId = typeof payload.rowId === "string" ? payload.rowId : "";
        const row = batch?.rows.find((entry) => entry.id === rowId);
        if (!batch || !row || batch.baseDigest !== frozen.edition.baseDigest) {
          return failure("rowId", rowId, "unknown_row", "Open the original import edition before resolving this row.");
        }
        let revised: ImportRow;
        if (typeof payload.correctedText === "string" || payload.resolution === "reopen") {
          const text = typeof payload.correctedText === "string" ? payload.correctedText :
            typeof row.correctedText === "string" ? row.correctedText : row.original;
          const checked = parsePortfolio(batch.header + "\n" + text, candidates, id);
          if (!checked.ok) return checked;
          if (checked.data.length !== 1) return failure("correctedText", rowId, "invalid_record", "Correct one CSV record at a time.");
          const correction = checked.data[0];
          revised = { ...correction, id: row.id, line: row.line, original: row.original,
            correctedText: text, errors: correction.errors.map((error) => ({ ...error, rowId })) };
        } else {
          const candidate = candidates.find(({ id }) => id === payload.drugId);
          const rejected = payload.resolution === "rejected" || payload.drugId === null;
          if (!rejected && (!candidate || row.status === "invalid" ||
              (row.candidateIds.length > 0 && !row.candidateIds.includes(candidate.id)))) {
            return failure("drugId", rowId, "invalid_resolution", "Choose a listed identity or explicitly reject the row.");
          }
          revised = { ...row, drugId: rejected ? null : candidate!.id, status: rejected ? "rejected" : "known",
            reason: rejected ? "operator_rejected" : "operator_confirmed",
            resolutionReason: typeof payload.reason === "string" ? payload.reason : payload.resolution };
        }
        records.set("imports", batches.map((entry) => entry.id === id
          ? { ...entry, rows: entry.rows.map((item) => item.id === rowId ? revised : item) } : entry));
        return { ok: true, data: revised };
      }

      if (module === "scout" && action.action === "calculate") {
        const query = { ...await currentQuery("scout"), ...object(payload.query), module: "scout" } as ModuleQuery;
        if (query.drugId !== undefined) return failure("query.drugId", "", "invalid_scope", "Use the complete origin and horizon.");
        const { frozen, addon } = await context(query);
        const scopedId = typeof payload.drugId === "string" ? payload.drugId : "";
        const requested = payload.candidates ?? frozen.ranks.filter(({ id }) => !scopedId || id === scopedId)
          .map(({ id }) => ({ drugId: id, ...seededComponents(query.territory === "TH" ? addon : null, id) }));
        if (!Array.isArray(requested) || requested.length === 0 || requested.length > frozen.ranks.length) {
          return failure("candidates", "", "invalid_candidates", "Choose eligible portfolio identities.");
        }
        if (payload.target != null && !isDate(payload.target)) {
          return failure("target", "", "invalid_date", "Supply a calendar target date.");
        }
        const weights = payload.weights ?? DEFAULT_WEIGHTS;
        const byId = new Map(frozen.ranks.map((row) => [row.id, row]));
        const seen = new Set<string>();
        const rows = [];
        for (const entry of requested) {
          const item = object(entry);
          const id = typeof item.drugId === "string" ? item.drugId : "";
          const released = byId.get(id);
          if (!released || seen.has(id) || item.ambiguous === true) {
            return failure("drugId", id, "ineligible_identity", "Choose a unique eligible dossier ID.");
          }
          seen.add(id);
          const reviews = [object(item.T), object(item.F)];
          for (const [index, review] of reviews.entries()) {
            if (review.value == null) continue;
            const disposition = review.value === 1 ? "confirmed_match" : index === 0 ? "completed_no_match" : "documented_mismatch";
            if (![0, 1].includes(review.value as number) || review.disposition !== disposition ||
              !["scope", "reviewerRole", "locator"].every((key) => typeof review[key] === "string" && !!review[key].trim())) {
              return failure(index === 0 ? "T" : "F", id, "unconfirmed_component", "Supply the scoped review, role, evidence locator and disposition.");
            }
          }
          const T = reviews[0].value ?? null, F = reviews[1].value ?? null;
          const result = calculate
            ? await calculate("preference", { midrank: released.midrank, weights, T, F, rowId: id }) as ReturnType<typeof preference>
            : preference(released.midrank, weights, T, F, id);
          if (!result.ok) return result;
          rows.push({ ...scoutProjection(released, frozen.ranks.length, frozen.capacity, result, T, F), reviews,
            status: result.data.status, synthetic: item.synthetic === true || released.source.synthetic === true });
        }
        const complete = rows.filter(({ status }) => status === "complete").sort((a, b) =>
          b.lower! - a.lower! || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
        const demonstration = calibrationRows({ ...query, drugId: scopedId || undefined }, frozen, addon, weights);
        const run = { weights, edition: frozen.edition, tieRule: TIE_RULE, horizon: query.horizon,
          territory: query.territory, target: payload.target ?? null, complete,
          needsEvidence: rows.filter(({ status }) => status !== "complete"),
          rows: demonstration.length ? demonstration : rows };
        records.set(validId(payload.id) ? "scout:" + payload.id : "scout:last:" + query.territory + ":" + scopedId, run);
        return { ok: true, data: run };
      }
      if (module === "scout" && action.action === "remove") {
        const scope = typeof payload.drugId === "string" ? payload.drugId : "";
        const territory = typeof payload.territory === "string" ? payload.territory : "TH";
        records.remove(validId(payload.id) ? "scout:" + payload.id : "scout:last:" + territory + ":" + scope);
        return { ok: true, data: { id: payload.id ?? null } };
      }

      if (module !== "studio") return rejectAction();
      const query = { ...await currentQuery("studio"), drugId: typeof payload.drugId === "string" ? payload.drugId : undefined };
      const key = "scenarios:" + (query.drugId ?? "");
      const local = list<StudioRow>(key);
      if (action.action === "remove" && validId(payload.id)) {
        records.set(key, local.filter((row) => row.inputs.id !== payload.id));
        return { ok: true, data: { id: payload.id } };
      }
      const { addon, frozen } = await context(query);
      if (query.drugId && !frozen.candidates.some(({ id }) => id === query.drugId)) {
        return failure("drugId", query.drugId, "ineligible_identity", "Open an eligible dossier.");
      }
      const seeds = seedScenarios(query, addon);
      if (action.action === "copy") {
        const id = payload.id ?? payload.scenarioId;
        const all = [...seeds, ...local.map(({ inputs }) => inputs)];
        const sources = all.filter((row) => row.id === id && (payload.version === undefined || row.version === payload.version));
        const source = sources.sort((a, b) => b.version - a.version)[0];
        let newId = payload.newId;
        if (newId === undefined && source) {
          const prefix = source.id.slice(0, 65) + "-copy-";
          let i = 1;
          while (all.some(({ id }) => id === prefix + i)) i++;
          newId = prefix + i;
        }
        if (!source || !validId(newId) || all.some(({ id }) => id === newId)) {
          return failure("newId", String(id ?? ""), "invalid_copy", "Choose a source revision and an unused scenario ID.");
        }
        const inputs = { ...source, id: newId, version: 1 };
        const row = { inputs, calculation: await calculateScenario(inputs), draft: true,
          copiedFrom: { id: source.id, version: source.version } };
        records.set(key, [...local, row]);
        return { ok: true, data: { ...row, id: inputs.id } };
      }
      if (action.action === "calculate") {
        const values = object(payload.inputs);
        const id = payload.scenarioId;
        const current = [...seeds, ...local.map(({ inputs }) => inputs)]
          .find((row) => row.id === id && row.version === payload.version);
        if (id !== undefined && !current) return failure("version", String(id), "unknown_revision", "Open the source scenario revision.");
        const whole = (value: unknown) => typeof value === "string" && /^\d+$/u.test(value) ? Number(value) : value;
        const inputs = (current ? { ...current, ...values, id: current.id, version: current.version, kind: current.kind,
          sellingMonths: whole(values.sellingMonths), unitsPerMonth: whole(values.unitsPerMonth) } : payload.inputs) as ScenarioInput;
        const result = await calculateScenario(inputs);
        if (!result.ok || payload.save === false) return result;
        if (current && seeds.some((seed) => seed === current)) {
          const same = Object.keys(current).every((key) => object(current)[key] === object(inputs)[key]);
          return same ? { ok: true, data: { rows: [studioRow({ inputs, calculation: result, draft: false })] } }
            : failure("version", inputs.id, "immutable_revision", "Copy the source before editing its inputs.");
        }
        const revisions = local.filter((row) => row.inputs.id === inputs.id);
        const existing = revisions.find((row) => row.inputs.version === inputs.version);
        const latest = Math.max(0, ...revisions.map((row) => row.inputs.version));
        if (seeds.some(({ id }) => id === inputs.id) || (existing ? !existing.draft : inputs.version !== latest + 1)) {
          return failure("version", inputs.id, "immutable_revision", "Copy the source or supply the next input version.");
        }
        const row = { inputs, calculation: result, draft: false, copiedFrom: existing?.copiedFrom };
        records.set(key, [...local.filter((item) => item !== existing), row]);
        return current ? { ok: true, data: { rows: [studioRow(row)] } } : result;
      }
      return rejectAction();
    },
  };
}

export function storageRecords(storage: () => Pick<Storage, "getItem" | "setItem" | "removeItem">, lane: string): LocalRecords {
  const key = (name: string) => "market-window:g3:1:" + lane + ":" + name;
  return {
    get(name) { return JSON.parse(storage().getItem(key(name)) ?? "null"); },
    set(name, value) { storage().setItem(key(name), JSON.stringify(value)); },
    remove(name) { storage().removeItem(key(name)); },
  };
}
