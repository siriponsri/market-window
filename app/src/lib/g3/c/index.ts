import {
  FTO_DISCLAIMER, G3_VERSION, type ActionResult, type LaneAdapter, type LaneContext,
  type LocalAction, type LocalRecords, type ModuleQuery, type ModuleView, type OpenTask,
  type ProjectedRow, type SourceRef,
} from "../index.ts";

interface EvidenceRow extends ProjectedRow {
  kind: string;
  drugId: string;
  territory: string;
  availableFrom: string;
  sourceIds: string[];
}

export type CoverageState = "CAPTURED-SCOPED" | "PENDING-EVENING" | "NOT_RUN" | "SOURCE-UNAVAILABLE";

export interface LaneCSourceRef extends SourceRef {
  license?: string | null;
  termsUrl?: string | null;
  coverageState?: CoverageState;
}

interface MemberCoverage {
  asOf: string;
  issuer: string;
  coverageState: CoverageState;
  termsUrl: string;
}

interface LaneCTask extends OpenTask {
  labelKey?: string;
}

export interface LaneCView extends ModuleView {
  sources: LaneCSourceRef[];
  openTasks: LaneCTask[];
  memberCoverage?: { "trials.json": MemberCoverage };
}

interface Evidence {
  edition: string;
  availableFrom?: string;
  rows: EvidenceRow[];
  sources: LaneCSourceRef[];
  baseDigests?: string[];
  memberCoverage?: LaneCView["memberCoverage"];
}

interface ReviewRow extends EvidenceRow {
  intendedAct: string;
  route: string;
  evidenceRoute: string | null;
  form: string;
  feature: string;
  owner: string;
  datedStatus: string;
  statusDate: string;
  originalClaimNumber: string | null;
  originalClaimSpan: string | null;
  parentClaimNumber: string | null;
  parentAvailable: boolean;
  synthetic: boolean;
}

interface ReviewActor {
  by: string;
  byName: string;
  on: string;
}

interface Flag extends ReviewActor {
  reason: string;
  resolved?: ReviewActor;
  withdrawnReview: Partial<Review>;
  withdrawnOnResolution?: Partial<Review>;
}

interface Signoff extends ReviewActor {
  question: string;
  recipient: string;
  gaps: string;
}

interface Review {
  revision: string;
  owner: string;
  verifiedBy?: string;
  verifiedAt?: string;
  lockedBy?: string;
  lockedAt?: string;
  verifiedByName?: string;
  verifiedOn?: string;
  lockedByName?: string;
  lockedOn?: string;
  signoff?: Signoff;
  flags?: Flag[];
  withdrawn?: boolean;
}

const REVIEW_FIELDS = ["verifiedBy", "verifiedAt", "verifiedByName", "verifiedOn",
  "lockedBy", "lockedAt", "lockedByName", "lockedOn", "signoff"] as const;

function openFlag(entry: Review) {
  return entry.flags?.find((flag) => !flag.resolved);
}

function withdraw(review: Review) {
  const withdrawn = Object.fromEntries(REVIEW_FIELDS
    .filter((field) => review[field] !== undefined)
    .map((field) => [field, review[field]]));
  if (review.verifiedAt) review.withdrawn = true;
  for (const field of REVIEW_FIELDS) delete review[field];
  return withdrawn;
}

function validTime(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    && date.toISOString() === (value.length === 20 ? value.replace("Z", ".000Z") : value);
}

function trimmed(value: unknown, min: number, max: number): string | undefined {
  const clean = typeof value === "string" ? value.trim() : "";
  const length = [...clean].length;
  return length >= min && length <= max ? clean : undefined;
}

const REVIEW_ROLES = ["Patent analyst", "Regulatory affairs", "Counsel"];
const SCIENCE_MEMBERS = ["chembl.json", "trials.json"];

interface PackMember<Drug> {
  schema: string;
  availableFrom: string;
  processed?: string;
  source: Omit<LaneCSourceRef, "sourceId" | "locator">;
  drugs: Record<string, Drug>;
}

interface StudyGroup {
  total: number;
  studies: { id: string; results?: boolean }[];
}

interface Molecule {
  molecule: string;
  name: string;
  mechanisms: { id: number; text: string; action: string | null; target: string | null }[];
}

function member(context: LaneContext, name: string): Evidence | undefined {
  return context.members[name] as Evidence | undefined;
}

function snapshots(context: LaneContext, name: string): Evidence[] {
  return (context.members[name] as { snapshots?: Evidence[] } | undefined)?.snapshots ?? [];
}

function asOf(context: LaneContext, name: string, cutoff: string): Evidence | undefined {
  return snapshots(context, name).filter((item) => item.availableFrom! <= cutoff).at(-1);
}

/** The packs named in `fto.json` hold real drugs, so they never show the fictional rows. */
function realPack(context: LaneContext): boolean {
  return member(context, "fto.json")?.baseDigests?.includes(context.edition.baseDigest) ?? false;
}

/** Expand the registered studies of one drug: the latest few of each group beside the full count. */
function studyEvidence(drugId: string, context: LaneContext): Evidence | undefined {
  const pack = context.members["trials-pack.json"] as PackMember<Record<string, StudyGroup>> | undefined;
  if (pack?.schema !== "mw-g3c-trials/1" || !Object.hasOwn(pack.drugs, drugId)) return;
  const studies = ["be", "phase3"].flatMap((group) => {
    const listed = pack.drugs[drugId][group];
    return (listed?.studies ?? []).map((study) => ({ group, total: listed.total, study }));
  });
  return {
    edition: pack.source.edition, availableFrom: pack.availableFrom,
    rows: studies.map(({ group, total, study }) => ({
      id: study.id, kind: "trial", drugId, territory: "GLOBAL", availableFrom: pack.availableFrom,
      trialId: study.id, group, groupTotal: total, processed: pack.processed, registry: study,
      hasResults: study.results ?? null, synthetic: false, sourceIds: [study.id],
    })),
    sources: studies.map(({ study }) => ({
      ...pack.source, sourceId: study.id, locator: "nctId=" + study.id,
      url: "https://clinicaltrials.gov/study/" + study.id,
    })),
  };
}

/** Expand the parent molecule of one drug and its mechanisms of action. */
function moleculeEvidence(drugId: string, context: LaneContext): Evidence | undefined {
  const pack = context.members["mechanisms.json"] as PackMember<Molecule> | undefined;
  if (pack?.schema !== "mw-g3c-mechanisms/1" || !Object.hasOwn(pack.drugs, drugId)) return;
  const { molecule, name, mechanisms } = pack.drugs[drugId];
  const sourceId = "chembl37/" + molecule;
  const shared = {
    drugId, territory: "GLOBAL", availableFrom: pack.availableFrom, moleculeId: molecule,
    synthetic: false, sourceIds: [sourceId],
  };
  return {
    edition: pack.source.edition, availableFrom: pack.availableFrom,
    rows: [
      { ...shared, id: sourceId, kind: "molecule", identity: name, parentMoleculeId: null },
      ...mechanisms.map((item) => ({
        ...shared, id: "chembl37/mechanism/" + item.id, kind: "mechanism",
        mechanism: item.text, actionType: item.action, targetId: item.target,
      })),
    ],
    sources: [{
      ...pack.source, sourceId, locator: "molecule_chembl_id=" + molecule,
      url: "https://www.ebi.ac.uk/chembl/explore/compound/" + molecule,
    }],
  };
}

function ftoEvidence(context: LaneContext, cutoff: string): Evidence | undefined {
  return realPack(context) ? member(context, "fto.json") : asOf(context, "fto-fixture.json", cutoff);
}

function sourceProjection(rows: EvidenceRow[], sources: LaneCSourceRef[]): LaneCSourceRef[] {
  const reachable = new Set(rows.flatMap((row) => row.sourceIds));
  const byId = new Map(sources.filter((source) => reachable.has(source.sourceId))
    .map((source) => [source.sourceId, source]));
  return [...byId.values()];
}

function scope(row: ReviewRow) {
  return [row.drugId, row.territory, row.intendedAct, row.route, row.form, row.feature];
}

function revision(row: ReviewRow, refs: SourceRef[]): string {
  const dependency = sourceProjection([row], refs);
  return JSON.stringify([
    ...scope(row), row.originalClaimNumber, row.originalClaimSpan, row.parentClaimNumber,
    row.parentAvailable, row.evidenceRoute, row.datedStatus, row.statusDate,
    dependency.map((source) => [source.sourceId, source.edition, source.sha256, source.locator]),
  ]);
}

function recordKey(row: ReviewRow, context: LaneContext): string {
  return "g3c/fto/" + JSON.stringify([context.edition.baseDigest, row.id, ...scope(row)]);
}

function reviews(row: ReviewRow, context: LaneContext, storage?: LocalRecords): Review[] {
  const value = storage?.get(recordKey(row, context));
  return Array.isArray(value) ? value as Review[] : [];
}

function reviewRow(row: ReviewRow, evidence: Evidence, context: LaneContext, storage?: LocalRecords) {
  const token = revision(row, evidence.sources);
  const history = reviews(row, context, storage);
  const current = history.find((entry) => entry.revision === token);
  const flag = history.find(openFlag);
  const activeFlag = flag && openFlag(flag);
  const hasPriorReview = history.some((entry) => entry.verifiedAt != null || entry.withdrawn);
  let reviewStatus = "unreviewed";
  let reviewAction = "verify";
  if (activeFlag) {
    reviewStatus = "flagged";
    reviewAction = "resolve-flag";
  } else if (row.kind === "thaiReview") {
    reviewStatus = "unresolved";
    reviewAction = "lookup";
  } else if (row.route !== row.evidenceRoute) {
    reviewStatus = "rejected";
    reviewAction = "seek-matching-evidence";
  } else if (row.parentClaimNumber && !row.parentAvailable) {
    reviewStatus = "parent-missing";
    reviewAction = "lookup-parent";
  } else if (row.kind === "claimReview" && !row.originalClaimSpan) {
    reviewStatus = "claim-missing";
    reviewAction = "lookup-claim";
  } else if (current?.lockedAt) {
    reviewStatus = "locked";
    reviewAction = "none";
  } else if (current?.verifiedAt) {
    reviewStatus = "verified";
    reviewAction = "lock";
  } else if (hasPriorReview) {
    reviewStatus = "reopened";
  }
  return {
    ...row, owner: current?.owner ?? row.owner, revision: token, evidenceEdition: evidence.edition,
    reviewStatus, reviewAction, disclaimer: FTO_DISCLAIMER,
    ...Object.fromEntries(REVIEW_FIELDS.map((field) => [
      field, reviewStatus === "locked" || (field !== "signoff" && reviewStatus === "verified")
        ? current?.[field] ?? null : null,
    ])),
    flagReason: activeFlag?.reason ?? null, flaggedBy: activeFlag?.by ?? null,
    flaggedByName: activeFlag?.byName ?? null, flaggedOn: activeFlag?.on ?? null,
  };
}

function task(row: EvidenceRow): LaneCTask | undefined {
  const owner = typeof row.owner === "string" ? row.owner : "Patent analyst";
  const labels: Record<string, string> = {
    "parent-missing": "Locate the original parent claim",
    "claim-missing": "Locate the original claim text",
    rejected: "Find evidence for the tablet presentation",
    unresolved: "Verify Thai patent status with the national authority",
    reopened: "Reverify the revised evidence",
    unreviewed: "Review the claim evidence for this scope",
    verified: "Lock the verified row for this scope",
    flagged: "Resolve the flagged issue",
  };
  const status = String(row.reviewStatus);
  if (Object.hasOwn(labels, status)) {
    return { id: "review/" + row.id, rowId: row.id, owner, label: labels[status], labelKey: "fto." + status };
  }
  if (row.kind === "thaiLookup") {
    return { id: "lookup/" + row.id, rowId: row.id, owner, label: "Verify the Thai patent record" };
  }
}

function read(query: ModuleQuery, context: LaneContext, storage?: LocalRecords): LaneCView {
  const cutoff = query.cutoff < context.edition.asOf ? query.cutoff : context.edition.asOf;
  const rows: EvidenceRow[] = [];
  const sources: LaneCSourceRef[] = [];
  const include = (evidence: Evidence | undefined, accepts = (_row: EvidenceRow) => true) => {
    if (!evidence || (evidence.availableFrom && evidence.availableFrom > cutoff)) return;
    rows.push(...evidence.rows.filter((row) => accepts(row) && row.availableFrom <= cutoff
      && (query.drugId == null || row.drugId === query.drugId)
      && (row.territory === query.territory || row.territory === "GLOBAL"
        || (query.module === "scientific" && query.territory === "TH" && row.scientificReference === true)
        || (query.module === "fto" && query.territory === "TH" && row.territory === "US")
        || (query.module === "patent" && ["TH", "US"].includes(query.territory)
          && ["usGrant", "thaiLookup", "listedConstraintRevision", "orangeBookPatentListing",
            "orangeBookExclusivity"].includes(row.kind))))
      .map((row) => query.module === "fto"
        ? reviewRow(row as ReviewRow, evidence, context, storage)
        : { ...row, evidenceEdition: evidence.edition }));
    sources.push(...evidence.sources);
  };

  if (query.module === "scientific") {
    if (!realPack(context)) include(member(context, "scientific-fixture.json"));
    for (const name of SCIENCE_MEMBERS) include(member(context, name));
    if (query.drugId != null) {
      include(moleculeEvidence(query.drugId, context));
      include(studyEvidence(query.drugId, context));
    }
    include(member(context, "orange-book.json"), (row) => row.scientificReference === true);
  } else if (query.module === "patent") {
    include(member(context, "patent.json"));
    include(member(context, "orange-book.json"));
    include(member(context, "patent-bq.json"));
    include(member(context, "us-listings.json"));
    if (!realPack(context)) include(asOf(context, "patent-editions.json", cutoff));
  } else if (query.module === "fto") {
    include(ftoEvidence(context, cutoff));
  }

  const openTasks = rows.flatMap((row) => {
    const next = task(row);
    return next ? [next] : [];
  });
  for (const row of rows.filter((entry) => entry.kind === "thaiLookup")) {
    openTasks.push({ id: "registration/" + row.id, rowId: row.id, owner: "Regulatory affairs",
      label: "Verify Thai registration with Thai FDA" });
  }
  if (query.module === "scientific" && rows.length) {
    openTasks.push({ id: "technical-feasibility", owner: "R&D",
      label: "Assess technical feasibility using local plant inputs" });
  }

  const trialCoverage = query.module === "scientific"
    ? member(context, "scientific-fixture.json")?.memberCoverage?.["trials.json"]
    : undefined;
  return {
    version: G3_VERSION, module: query.module,
    status: rows.length ? (query.module === "fto" ? "available" : "partial") : "unavailable",
    rows, units: query.module === "scientific" ? { assayValue: "per row assayUnit",
      strength: "per presentation" } : {},
    sources: sourceProjection(rows, sources), openTasks, edition: context.edition,
    ...(trialCoverage && trialCoverage.asOf <= cutoff
      ? { memberCoverage: { "trials.json": trialCoverage } } : {}),
    ...(query.module === "fto" ? { disclaimer: FTO_DISCLAIMER } : {}),
  };
}

function failure(code: string, field: string, rowId: string, message: string): ActionResult {
  const error = { code, field, rowId, message, disclaimer: FTO_DISCLAIMER };
  return { ok: false, errors: [error] };
}

function act(action: LocalAction, context: LaneContext, storage: LocalRecords): ActionResult {
  const payload = action.payload as Record<string, unknown> | undefined;
  const rowId = typeof payload?.rowId === "string" ? payload.rowId : "";
  if (action.module !== "fto") {
    return failure("unsupported_action", "module", rowId, "This action requires the FTO workspace.");
  }
  const evidence = ftoEvidence(context, context.edition.asOf);
  const seed = evidence?.rows.find((item) => item.id === rowId) as ReviewRow | undefined;
  if (!seed || !evidence) return failure("row_unavailable", "rowId", rowId, "Select an available FTO row.");
  const row = reviewRow(seed, evidence, context, storage);
  if (payload?.revision !== row.revision) {
    return failure("stale_revision", "revision", rowId, "Refresh the row before applying this action.");
  }
  if (action.action === "exportReferral") {
    const next = task(row);
    if (!next) return failure("no_open_task", "rowId", rowId, "This row has no outstanding referral.");
    return { ok: true, data: {
      disclaimer: FTO_DISCLAIMER, edition: context.edition, evidenceEdition: evidence.edition,
      rowId, drugId: row.drugId, territory: row.territory, intendedAct: row.intendedAct,
      route: row.route, form: row.form, feature: row.feature, status: row.reviewStatus,
      synthetic: row.synthetic, statusDate: row.statusDate, task: next,
      sources: sourceProjection([row], evidence.sources),
    } };
  }
  if (action.action === "remove") {
    storage.remove(recordKey(seed, context));
    return { ok: true, data: reviewRow(seed, evidence, context, storage) };
  }

  const role = typeof payload?.role === "string" ? payload.role : "";
  if (!REVIEW_ROLES.includes(role)) {
    return failure("invalid_role", "role", rowId, "Choose Patent analyst, Regulatory affairs or Counsel.");
  }
  const name = action.action;
  if (!["assign", "verify", "lock", "flag", "unflag", "signoff"].includes(name)) {
    return failure("unsupported_action", "action", rowId, "Choose an FTO review action.");
  }
  const at = payload?.at;
  const reviewer = trimmed(payload?.reviewer, 1, 80);
  if (name !== "assign" && !validTime(at)) {
    return failure("invalid_time", "at", rowId, "Enter a valid UTC timestamp.");
  }
  if (name !== "assign" && !reviewer) {
    return failure("invalid_reviewer", "reviewer", rowId, "Enter a name of 1 to 80 characters.");
  }
  const actor = { by: role, byName: reviewer!, on: at as string };
  const history = structuredClone(reviews(seed, context, storage));
  const previous = history.find((entry) => entry.revision === row.revision);
  const change: Review = previous ?? { revision: row.revision, owner: seed.owner };
  if (row.reviewStatus === "locked" && name !== "flag" && name !== "signoff") {
    return failure("row_locked", "rowId", rowId, "The scoped revision is locked.");
  }
  if (name === "assign") {
    change.owner = role;
  } else if (name === "verify") {
    if (!["unreviewed", "reopened"].includes(row.reviewStatus)) {
      return failure("verification_blocked", "rowId", rowId, "Resolve the scope or dependency before verification.");
    }
    change.verifiedBy = role;
    change.verifiedAt = context.edition.asOf;
    change.verifiedByName = actor.byName;
    change.verifiedOn = actor.on;
  } else if (name === "lock") {
    if (row.reviewStatus !== "verified") {
      return failure("verification_required", "rowId", rowId, "Verify this revision before locking it.");
    }
    change.lockedBy = role;
    change.lockedAt = context.edition.asOf;
    change.lockedByName = actor.byName;
    change.lockedOn = actor.on;
  } else if (name === "flag") {
    if (row.reviewStatus === "flagged") {
      return failure("already_flagged", "rowId", rowId, "Resolve the existing flag first.");
    }
    const reason = trimmed(payload?.reason, 3, 500);
    if (!reason) return failure("invalid_reason", "reason", rowId, "Enter a reason of 3 to 500 characters.");
    const withdrawnReview = withdraw(change);
    (change.flags ??= []).push({ ...actor, reason, withdrawnReview });
  } else if (name === "unflag") {
    const entry = history.find(openFlag);
    const flag = entry && openFlag(entry);
    if (!flag) return failure("flag_required", "rowId", rowId, "This row has no open flag.");
    flag.resolved = actor;
    flag.withdrawnOnResolution = withdraw(change);
  } else if (name === "signoff") {
    if (row.reviewStatus !== "locked") {
      return failure("lock_required", "rowId", rowId, "Lock this revision before signing off.");
    }
    // Another window may have signed off since this one read the row. The caller names the record it saw.
    if ((change.signoff?.on ?? null) !== (payload?.replaces ?? null)) {
      return failure("signoff_changed", "revision", rowId, "Refresh the row before replacing this sign-off.");
    }
    const signoff = { ...actor, question: "", recipient: "", gaps: "" };
    for (const field of ["question", "recipient", "gaps"] as const) {
      const value = trimmed(payload?.[field], 1, 500);
      if (!value) return failure("invalid_signoff", field, rowId, "Enter 1 to 500 characters.");
      signoff[field] = value;
    }
    change.signoff = signoff;
  }
  if (!previous) history.push(change);
  storage.set(recordKey(seed, context), history);
  return { ok: true, data: reviewRow(seed, evidence, context, storage) };
}

export function diffPatentEditions(context: LaneContext, from: string, to: string) {
  const editions = snapshots(context, "patent-editions.json");
  const prior = editions.find((item) => item.edition === from);
  const next = editions.find((item) => item.edition === to);
  if (!prior || !next) return undefined;
  const oldRows = new Map(prior.rows.map((row) => [row.id, row]));
  const newRows = new Map(next.rows.map((row) => [row.id, row]));
  return [...new Set([...oldRows.keys(), ...newRows.keys()])].flatMap((id) => {
    const before = oldRows.get(id) ?? null;
    const after = newRows.get(id) ?? null;
    return JSON.stringify(before) === JSON.stringify(after) ? [] : [{ id, before, after }];
  });
}

export const adapter = { readModule: read, runLocalAction: act } satisfies LaneAdapter;
