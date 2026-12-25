import {
  FTO_DISCLAIMER, G3_VERSION,
  type ActionResult, type LaneAdapter, type LaneContext, type LocalAction, type ModuleQuery,
  type LocalRecords, type ModuleView, type OpenTask, type ProjectedRow, type SourceRef,
} from "../index.ts";

export type CoverageState = "CAPTURED-SCOPED" | "PENDING-EVENING" | "NOT_RUN" | "SOURCE-UNAVAILABLE";

export interface LaneBSourceRef extends SourceRef {
  coverageState?: CoverageState;
  license?: string;
  termsUrl?: string;
  issuer?: string;
  capturedAt?: string;
}

const countedRoles = ["holder", "manufacturer", "sponsor", "applicant", "recorded-assignee"] as const;
export type CompetitorCounts = Record<"presentations" | typeof countedRoles[number], number>;

export interface LaneBView extends ModuleView<BRow> {
  sources: LaneBSourceRef[];
  counts?: CompetitorCounts;
}

interface BRow extends ProjectedRow {
  country: string;
  kind: string;
  unit?: string;
  measure?: string;
}

interface EvidenceEntry {
  module: string;
  drugId: string;
  availableOn: string;
  row: BRow;
  sources: LaneBSourceRef[];
  tasks: OpenTask[];
}

const modules = new Set(["market", "competitor", "regulatory"]);
const exportFields = [
  "id", "country", "authority", "edition", "status", "kind", "form", "route", "strength",
  "registrationStatus", "beWaiverStatus", "nationalAdoptionStatus", "registrationDate", "applicationNumber",
  "approvalDate", "availableOn",
] as const;
const exportSourceFields = ["sourceId", "edition", "sha256", "locator", "url", "synthetic", "issuer", "license", "termsUrl", "capturedAt", "coverageState"] as const;
const exportTaskFields = ["id", "label", "rowId", "owner"] as const;

function unique<T>(records: T[], key: (record: T) => string): T[] {
  const seen = new Set<string>();
  return records.filter(record => {
    const id = key(record);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function entries(context: LaneContext): EvidenceEntry[] {
  return ["modules.json", "captured-observations.json", "us-products.json", "thai.json"].flatMap(name => {
    const member = context.members[name] as { schema?: string; entries?: EvidenceEntry[] } | undefined;
    return member?.schema === "mw-g3b/1" && Array.isArray(member.entries) ? member.entries : [];
  });
}

interface SeriesMember {
  schema?: string;
  availableOn: string;
  country: string;
  channel: string;
  units: Record<string, string>;
  periods: string[];
  sources: Record<string, LaneBSourceRef>;
  drugs: Record<string, Record<string, unknown>>;
}

/** The national files keep one list per measure. Each quarter becomes an ordinary market point here. */
function seriesEntries(name: "medicaid" | "england", drugId: string, context: LaneContext): EvidenceEntry[] {
  const member = context.members[`${name}.json`] as SeriesMember | undefined;
  if (member?.schema !== `mw-g3b-${name}/1` || !Object.hasOwn(member.drugs, drugId)) return [];
  const drug = member.drugs[drugId];
  const periods = member.periods.slice(member.periods.indexOf(drug.from as string));
  return Object.entries(member.units).flatMap(([measure, unit]) => periods.map((period, index) => {
    const value = (drug[measure] as (number | "suppressed" | null)[])[index];
    return {
      module: "market", drugId, availableOn: member.availableOn, tasks: [],
      row: {
        id: `${name}:${measure}:${period}`, country: member.country, measure, kind: "market-point", unit,
        channel: member.channel, period, value: typeof value === "number" ? value : null,
        coverage: typeof value === "number" ? "reported" : value ?? "missing-quarter",
        lastObservation: member.periods[member.periods.length - 1],
        ...(name === "medicaid" ? { packages: drug.packages } : { substances: drug.substances }),
      },
      sources: [member.sources[period.slice(0, 4)], ...(name === "medicaid" ? [member.sources.packages] : [])],
    };
  }));
}

interface ApprovalsMember {
  schema?: string;
  availableOn: string;
  source: LaneBSourceRef & { url: string };
  drugs: Record<string, (Record<string, unknown> & { applicationNumber: string })[]>;
}

/** First FDA approvals. The source of each row points at FDA's own page of that application. */
function approvalEntries(drugId: string, context: LaneContext): EvidenceEntry[] {
  const member = context.members["approvals.json"] as ApprovalsMember | undefined;
  if (member?.schema !== "mw-g3b-approvals/1" || !Object.hasOwn(member.drugs, drugId)) return [];
  const { source } = member;
  return member.drugs[drugId].map(row => {
    const number = row.applicationNumber.slice(3);
    return {
      module: "regulatory", drugId, availableOn: member.availableOn, tasks: [],
      row: { ...row, id: `drugs-at-fda:${row.applicationNumber}`, country: "US", authority: "FDA", kind: "approval", edition: source.edition },
      sources: [{ ...source, url: source.url + number, locator: source.locator + number }],
    };
  });
}

function competitorCounts(rows: BRow[]): CompetitorCounts {
  const counts: CompetitorCounts = {
    presentations: unique(rows.filter(row => row.kind === "presentation"),
      row => JSON.stringify([row.country, row.id])).length,
    holder: 0, manufacturer: 0, sponsor: 0, applicant: 0, "recorded-assignee": 0,
  };
  for (const role of countedRoles) {
    const kind = role === "sponsor" ? "pipeline-lead" : "company-role";
    const candidates = rows.filter(row => row.kind === kind && row.role === role &&
      typeof row.originalName === "string" && row.originalName.length > 0 &&
      (role !== "sponsor" || (typeof row.trialId === "string" && row.trialId.length > 0)));
    counts[role] = unique(candidates, row => JSON.stringify([
      row.country, row.originalName, role === "sponsor" && typeof row.trialId === "string" ? row.trialId : "",
    ])).length;
  }
  return counts;
}

function readModule(query: ModuleQuery, context: LaneContext): LaneBView {
  const territory = query.territory.trim().toUpperCase();
  const matched = modules.has(query.module) && query.drugId && /^\d{4}-\d{2}-\d{2}$/.test(query.cutoff)
    ? [...entries(context), ...approvalEntries(query.drugId, context), ...seriesEntries("medicaid", query.drugId, context),
      ...seriesEntries("england", query.drugId, context)].filter(entry => entry.module === query.module && entry.drugId === query.drugId &&
      entry.availableOn <= query.cutoff && (territory === "ALL" || entry.row.country === territory))
    : [];
  const rows = matched.map(entry => ({ ...entry.row, availableOn: entry.availableOn, sourceRefs: entry.sources }));
  const units: Record<string, string> = {};
  for (const { measure, unit } of matched.map(entry => entry.row)) {
    if (measure && unit) units[measure] = unit;
  }
  return {
    version: G3_VERSION,
    module: query.module,
    status: rows.length === 0 ? "unavailable" : "partial",
    rows,
    units,
    ...(query.module === "competitor" ? { counts: competitorCounts(rows) } : {}),
    sources: unique(matched.flatMap(entry => entry.sources),
      source => JSON.stringify([source.sourceId, source.edition, source.sha256, source.locator])),
    openTasks: unique(matched.flatMap(entry => entry.tasks), task => task.id),
    edition: context.edition,
  };
}

function pick(value: object, keys: readonly string[]) {
  return Object.fromEntries(keys.filter(key => Object.hasOwn(value, key))
    .map(key => [key, (value as Record<string, unknown>)[key]]));
}

function runLocalAction(action: LocalAction, context: LaneContext, _storage?: LocalRecords): ActionResult {
  const reject = (code: string, field: string, message: string): ActionResult =>
    ({ ok: false, errors: [{ code, field, rowId: "", message }] });
  if (action.module !== "regulatory" || action.action !== "exportReferral") {
    return reject("unsupported-action", "action", "Lane B supports a regulatory export preview.");
  }
  const payload = action.payload as Partial<ModuleQuery> | null;
  if (typeof payload?.drugId !== "string" || typeof payload.territory !== "string" ||
      typeof payload.cutoff !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(payload.cutoff)) {
    return reject("invalid-scope", "payload", "Provide the drug, territory and ISO cutoff for the preview.");
  }
  if (payload.release !== context.edition.id && payload.release !== context.edition.baseDigest) {
    return reject("invalid-scope", "release", "Select the verified edition or base digest.");
  }
  const view = readModule({ ...payload, drugId: payload.drugId, territory: payload.territory,
    cutoff: payload.cutoff, module: "regulatory", release: payload.release, horizon: 24 }, context);
  if (view.status === "unavailable") return reject("unavailable", "drugId", "No regulatory rows in this scope.");
  return { ok: true, data: {
    version: view.version, edition: view.edition, cutoff: payload.cutoff,
    rows: view.rows.map(row => ({ ...pick(row, exportFields),
      sourceRefs: (row.sourceRefs as LaneBSourceRef[]).map(source => pick(source, exportSourceFields)) })),
    sources: view.sources.map(source => pick(source, exportSourceFields)),
    openTasks: view.openTasks.map(task => pick(task, exportTaskFields)),
    disclaimer: FTO_DISCLAIMER,
  } };
}

export const adapter = { readModule, runLocalAction } satisfies LaneAdapter;
