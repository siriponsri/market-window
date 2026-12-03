import { parseDay } from "../dates.ts";
import { sha256 } from "../packReader.ts";
import { readSearchRecord, type SearchRow } from "./search.ts";
import { bindSpec, checkEvaluatorReturn, type Binding, type SharedSpec, type SpecField, type SpecRef } from "./spec.ts";

interface DatedTrace {
  observedOn: string;
  traceId: string;
}

interface Candidate {
  provenance: "US_SNAPSHOT" | "FIXTURE";
  snapshot: DatedTrace & { edition: string };
  publicationId: string | null;
  applicationId: string | null;
  claimNumber: string | null;
  claimLocator: string | null;
  originalSpan: string | null;
  parentClaimNumber: string | null;
  parentClaimLocator: string | null;
  familyId: string | null;
  register: readonly DatedTrace[];
}

interface Scope {
  jurisdiction: string;
  activity: string;
  specFields: readonly SpecField[];
  candidates: readonly Candidate[];
}

export interface HandoffInput {
  spec: SpecRef;
  evidenceSha256: string;
  asOf: string;
  scopes: readonly Scope[];
}

const VERSION = "mw-handoff/1.0.0";
const PENDING = "human-pending";
const UNVERIFIED = "UNVERIFIED";
const NOTICE = "Evidence packet for professional review. Qualified counsel determines freedom to operate.";
const DISPOSITIONS = ["ACCEPTED_FOR_FURTHER_REVIEW", "NEEDS_ADDITIONAL_FACTS",
  "EVIDENCE_INCOMPLETE", "SEARCH_SCOPE_INSUFFICIENT", "SPEC_MISMATCH"] as const;
type Disposition = (typeof DISPOSITIONS)[number];

const text = (value: unknown): value is string =>
  typeof value === "string" && !/[\uD800-\uDFFF]/u.test(value)
  && /[^\p{White_Space}\p{Cc}\u200B\uFEFF]/u.test(value);
const day = (value: unknown): value is string =>
  typeof value === "string" && value.length === 10 && parseDay(value) !== null;
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const keys = (value: Record<string, unknown>, expected: readonly string[]) =>
  Object.keys(value).length === expected.length && expected.every((key) => Object.hasOwn(value, key));

const onOrBefore = (value: unknown, cutoff: string): value is string => day(value) && value <= cutoff;

function datedTrace(value: DatedTrace, cutoff: string): DatedTrace | null {
  if (!value || !onOrBefore(value.observedOn, cutoff) || !text(value.traceId)) return null;
  return { observedOn: value.observedOn, traceId: value.traceId };
}

function projectCandidate(candidate: Candidate, jurisdiction: string, cutoff: string) {
  if (!candidate || (candidate.provenance !== "FIXTURE"
    && !(candidate.provenance === "US_SNAPSHOT" && jurisdiction === "US"))) return null;
  const snapshot = datedTrace(candidate.snapshot, cutoff);
  if (!snapshot || !text(candidate.snapshot.edition) || !Array.isArray(candidate.register)) return null;
  const { publicationId = null, applicationId = null, claimNumber = null, claimLocator = null,
    originalSpan = null, parentClaimNumber = null, parentClaimLocator = null, familyId = null } = candidate;
  if ((publicationId === null && applicationId === null)
    || ![publicationId, applicationId, claimNumber, claimLocator, originalSpan,
      parentClaimNumber, parentClaimLocator, familyId].every((value) => value === null || text(value))
    || (parentClaimLocator !== null && parentClaimNumber === null)) return null;
  const register = [];
  for (const row of candidate.register) {
    const trace = datedTrace(row, cutoff);
    if (!trace) return null;
    register.push({ ...trace, label: UNVERIFIED });
  }
  return {
    label: candidate.provenance === "US_SNAPSHOT" ? "observed" as const : "scenario" as const,
    provenance: candidate.provenance,
    snapshot: { ...snapshot, edition: candidate.snapshot.edition },
    identity: { publicationId, applicationId },
    claim: { claimNumber, claimLocator, originalSpan },
    dependency: { parentClaimNumber, parentClaimLocator },
    familyId,
    register,
    registerGap: register.length ? null : "NO_DATED_REGISTER_EVIDENCE",
  };
}

function questions(jurisdiction: string) {
  const register = jurisdiction === "TH" ? "TH_DIP" : jurisdiction === "US" ? "USPTO" : "NATIONAL_REGISTER";
  const question = (id: string, owner: string, nextSource: string, prompt: string) =>
    ({ id, owner, nextSource, prompt, label: PENDING });
  const result = [
    question("SEARCH_SCOPE", "FTO_EVALUATOR", "SEARCH_RECORD", "Does the recorded search cover this jurisdiction and activity?"),
    question("CLAIM_AND_DEPENDENCY", "FTO_EVALUATOR", "PATENT_PUBLICATION",
      "Which original claim and parent claim should be reviewed against the linked spec fields?"),
    question("STATUS_TERM_EXTENSIONS", "FTO_EVALUATOR", register,
      "Which dated register records support a review of status, expiry and extensions?"),
  ];
  if (jurisdiction === "TH") {
    result.push(
      question("TH_COUNTERPART", "FTO_EVALUATOR", "TH_DIP", "Which Thai records, if any, belong to the patent family?"),
      question("TH_FILING", "REGULATORY_AFFAIRS", "TH_FDA", "What evidence does Regulatory Affairs need for the Thai filing?"),
    );
  }
  return result;
}

// The packet preimage uses sorted ASCII object keys and preserves array order.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (object(value)) {
    return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

const digest = (value: unknown) => sha256(new TextEncoder().encode(canonical(value)));

function specRef({ caseId, specId, version, specSha256 }: SpecRef): SpecRef {
  return { caseId, specId, version, specSha256 };
}

function specValues(spec: SharedSpec): Record<SpecField, string | null> {
  return {
    "presentation.ingredient": spec.presentation.ingredient,
    "presentation.strength": spec.presentation.strength,
    "presentation.dosageForm": spec.presentation.dosageForm,
    "presentation.route": spec.presentation.route,
    jurisdiction: spec.jurisdiction,
    channel: spec.channel,
    cutoff: spec.cutoff,
  };
}

function projectIssue(scope: Scope, spec: SharedSpec, asOf: string, cutoff: string, rows: readonly SearchRow[] | null) {
  if (!scope || typeof scope.jurisdiction !== "string" || !/^[A-Z]{2}$/.test(scope.jurisdiction)
    || scope.jurisdiction.length !== 2 || !text(scope.activity) || /[^a-z-]/.test(scope.activity)
    || !/^[a-z]+(?:-[a-z]+)*$/.test(scope.activity)
    || !Array.isArray(scope.specFields) || !Array.isArray(scope.candidates)) return null;
  const fields = specValues(spec);
  const linkedFields: readonly SpecField[] = scope.specFields;
  if (!linkedFields.length || !linkedFields.every((field) => text(field) && Object.hasOwn(fields, field))
    || new Set(linkedFields).size !== linkedFields.length) return null;
  const candidates = [];
  for (const candidate of scope.candidates) {
    const projected = projectCandidate(candidate, scope.jurisdiction, cutoff);
    if (!projected) return null;
    candidates.push(projected);
  }

  const scopedRows = rows?.filter((row) => row.market === scope.jurisdiction) ?? null;
  if (scopedRows?.some((row) => [row.coverageEnd, row.executedOn]
    .some((date) => date !== null && !onOrBefore(date, cutoff)))) return null;

  return {
    issueId: scope.jurisdiction + "/" + scope.activity,
    jurisdiction: scope.jurisdiction,
    activity: scope.activity,
    asOf,
    label: PENDING,
    specFields: linkedFields.map((field) => ({
      field,
      value: fields[field],
      missingOwner: spec.missingOwners.find((item) => item.field === field)?.owner ?? null,
    })),
    candidates,
    candidateGap: candidates.length ? null : "NO_ADMITTED_CANDIDATE",
    registerGap: candidates.every((candidate) => candidate.register.length === 0)
      ? "NO_DATED_REGISTER_EVIDENCE" : null,
    searchRows: structuredClone(scopedRows),
    searchGap: scopedRows === null ? "SEARCH_RECORD_UNAVAILABLE"
      : scopedRows.length === 0 ? "NO_RECORDED_SCOPE" : null,
    checks: {
      legalStatus: UNVERIFIED,
      expiry: UNVERIFIED,
      extensions: UNVERIFIED,
      thaiCounterparts: scope.jurisdiction === "TH" ? UNVERIFIED : null,
    },
    questions: questions(scope.jurisdiction),
  };
}

interface PacketBody {
  version: typeof VERSION;
  spec: SpecRef;
  evidenceSha256: string;
  asOf: string;
  issues: NonNullable<ReturnType<typeof projectIssue>>[];
  searchNotice: string | null;
  notice: string;
  legalClearanceIssued: false;
}

export type HandoffPacket = Readonly<PacketBody & { binding: Binding }>;

/** Build from the selected, verified spec and its admitted evidence and P05 records. */
export async function buildHandoffPacket(
  input: HandoffInput, spec: SharedSpec, searchRecords: unknown,
): Promise<HandoffPacket | null> {
  if (!input?.spec || !day(input.asOf) || typeof input.evidenceSha256 !== "string"
    || input.evidenceSha256.length !== 64 || /[^0-9a-f]/.test(input.evidenceSha256)
    || !Array.isArray(input.scopes) || !input.scopes.length) return null;
  const cutoff = spec.cutoff && spec.cutoff < input.asOf ? spec.cutoff : input.asOf;
  const search = readSearchRecord(searchRecords, spec.caseId);
  const issues = [];
  const seen = new Set<string>();
  for (const scope of input.scopes) {
    const issue = projectIssue(scope, spec, input.asOf, cutoff, search?.rows ?? null);
    if (!issue || seen.has(issue.issueId)) return null;
    seen.add(issue.issueId);
    issues.push(issue);
  }
  const body: PacketBody = {
    version: VERSION, spec: specRef(input.spec), evidenceSha256: input.evidenceSha256,
    asOf: input.asOf, issues, searchNotice: search?.notice ?? null,
    notice: NOTICE, legalClearanceIssued: false,
  };
  const header = bindSpec(spec, { ...body.spec, packetSha256: await digest(body) });
  if (!header) return null;
  return { ...body, binding: { ...body.spec, packetSha256: header.packetSha256 } };
}

export interface HandoffReturn {
  binding: Binding;
  reviewerId: string;
  reviewedOn: string;
  issues: readonly { issueId: string; disposition: Disposition; openQuestionIds: readonly string[] }[];
}

type ReturnDecision = { accepted: true } |
  { accepted: false; reason: "STALE_BINDING" | "INVALID_PACKET" | "INVALID_RETURN" };

function validIssues(issues: unknown, packet: HandoffPacket): boolean {
  if (!Array.isArray(issues) || issues.length !== packet.issues.length) return false;
  const pending = new Map(packet.issues.map((issue) => [issue.issueId, new Set(issue.questions.map((q) => q.id))]));
  return issues.every((row: unknown) => {
    if (!object(row) || !keys(row, ["issueId", "disposition", "openQuestionIds"]) || !text(row.issueId)
      || !DISPOSITIONS.some((disposition) => disposition === row.disposition)
      || !Array.isArray(row.openQuestionIds)) return false;
    const allowed = pending.get(row.issueId);
    if (!allowed || new Set(row.openQuestionIds).size !== row.openQuestionIds.length
      || !row.openQuestionIds.every((id) => allowed.has(id))) return false;
    return pending.delete(row.issueId);
  });
}

/** Validate adequacy dispositions. Load current independently in the same transaction as persistence. */
export async function validateHandoffReturn(
  candidate: unknown, packet: HandoffPacket, current: Binding | null,
): Promise<ReturnDecision> {
  const candidateBinding = object(candidate) && object(candidate.binding) ? candidate.binding as unknown as Binding : null;
  const currency = checkEvaluatorReturn(candidateBinding, current);
  if (!currency.accepted) return currency;
  if (!checkEvaluatorReturn(packet.binding, current).accepted) return { accepted: false, reason: "STALE_BINDING" };

  const { binding, ...body } = packet;
  if (!checkEvaluatorReturn({ ...body.spec, packetSha256: await digest(body) }, binding).accepted) {
    return { accepted: false, reason: "INVALID_PACKET" };
  }
  if (!object(candidate) || !object(candidate.binding)
    || !keys(candidate.binding, ["caseId", "specId", "version", "specSha256", "packetSha256"])
    || !keys(candidate, ["binding", "reviewerId", "reviewedOn", "issues"])
    || !text(candidate.reviewerId) || !day(candidate.reviewedOn) || candidate.reviewedOn < packet.asOf
    || !validIssues(candidate.issues, packet)) {
    return { accepted: false, reason: "INVALID_RETURN" };
  }
  return { accepted: true };
}
