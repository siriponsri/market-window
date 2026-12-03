import { sha256, type ReadFile } from "../packReader.ts";
import { RESEARCH_VERSION, type Binding, type EvidenceRef, type Field, type Label, type Pane,
  type ResearchQuery, type Scope, type SpecHeader, type Status, type Trace } from "./contract.ts";

export const RESEARCH_LIMITS = {
  "manifest.json": 128 * 1024,
  "fields.json": 2 * 1024 * 1024,
  "sources.json": 128 * 1024,
  "receipts.json": 128 * 1024,
  NOTICE: 16 * 1024,
} as const;
const members = ["fields.json", "sources.json", "receipts.json", "NOTICE"] as const;
const staleReason = "Case binding differs from the sealed spec or packet.";
const reasons: Record<string, string> = {
  unsupported: "This field or evidence state is outside the reviewed projection.",
  "source-pin": "The source is missing or does not match its reviewed SHA-256.",
  "receipt-pin": "The receipt is missing or does not match its reviewed SHA-256.",
  "source-locator": "The exact source locator is missing.",
  "receipt-locator": "The exact receipt locator is missing.",
  denied: "The source content is outside the public admission boundary.",
};
const provenance = ["observed", "diagnostic", "assumed", "synthetic", "official-projection", "derived", "unknown", "missing"];
const statuses = [null, "BLOCKED", "NOT_RUN", "EXCLUDED"];
const originalStates = [...statuses, "UNVERIFIED", "SIMULATION", "NOT_ESTIMABLE", "NOT_REVIEWED",
  "NOT_MEASURED", "REVISED_HISTORY_DIAGNOSTIC", "MISSING", "CURRENT_RELEASE", "OBSERVED",
  "ASSUMED", "SYNTHETIC", "OFFICIAL_PROJECTION", "DERIVED", "UNKNOWN"];

type Obj = Record<string, unknown>;
const record = (x: unknown): x is Obj => x !== null && typeof x === "object" && !Array.isArray(x);
const keys = (x: unknown, list: readonly string[]): x is Obj =>
  record(x) && Object.keys(x).length === list.length && list.every((key) => Object.hasOwn(x, key));
const nonempty = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const str = (x: unknown): x is string | null => x === null || nonempty(x);
const id = (x: unknown): x is string => typeof x === "string" && /^[A-Za-z0-9][A-Za-z0-9_.-]*$/u.test(x);
const digest = (x: unknown): x is string => typeof x === "string" && /^[a-f0-9]{64}$/u.test(x);
const day = (x: unknown): x is string => {
  if (typeof x !== "string" || !/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/u.test(x)) return false;
  const date = new Date(x + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === x;
};
const nullableDay = (x: unknown): x is string | null => x === null || day(x);
const before = (x: string | null, cutoff: string) => x === null || x <= cutoff;
const parse = (bytes: Uint8Array): unknown => JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));

function isBinding(value: unknown): value is Binding {
  return keys(value, ["caseId", "specId", "version", "specSha256", "packetSha256"]) &&
    nonempty(value.caseId) && nonempty(value.specId) && nonempty(value.version) &&
    digest(value.specSha256) && digest(value.packetSha256);
}

export function sameBinding(a: Binding, b: Binding): boolean {
  return a.caseId === b.caseId && a.specId === b.specId && a.version === b.version &&
    a.specSha256 === b.specSha256 && a.packetSha256 === b.packetSha256;
}

function isHeader(value: unknown): value is SpecHeader {
  return keys(value, ["binding", "presentation", "jurisdiction", "channel", "cutoff", "missingOwners"]) &&
    isBinding(value.binding) && str(value.presentation) && str(value.jurisdiction) && str(value.channel) &&
    day(value.cutoff) && record(value.missingOwners) && Object.values(value.missingOwners).every(str);
}

function isScope(value: unknown): value is Scope {
  return keys(value, ["id", "kind", "endpoint", "geography", "presentation", "exposure", "eventPeriod",
    "availableOn", "cutoff", "retrievedOn", "limitation"]) &&
    id(value.id) && (value.kind === "general" || value.kind === "case") && nonempty(value.endpoint) &&
    str(value.geography) && str(value.presentation) && nonempty(value.exposure) && str(value.eventPeriod) &&
    day(value.availableOn) && nullableDay(value.cutoff) && nullableDay(value.retrievedOn) && nonempty(value.limitation);
}

function isLocator(x: unknown): x is string {
  return typeof x === "string" && /^(json:\/[^\s]+|csv:[^=#]+=[^#]+#[^#]+|lines:[1-9]\d*-[1-9]\d*)$/u.test(x);
}

function reference(ref: unknown, pins: Obj, assets: Obj, role: "source" | "receipt"): [EvidenceRef | null, string | null] {
  if (!keys(ref, ["id", "locator"]) || !isLocator(ref.locator)) return [null, role + "-locator"];
  if (!id(ref.id)) return [null, role + "-pin"];
  const info = assets[ref.id], pin = pins[ref.id];
  if (!keys(info, ["issuer", "edition", "sha256", "summary", "rights"]) || !digest(pin) || info.sha256 !== pin ||
      !nonempty(info.issuer) || !nonempty(info.edition) || !nonempty(info.summary) ||
      !keys(info.rights, ["license", "termsUrl", "attribution", "transformation", "redistribution", "commercialUse"]) ||
      !nonempty(info.rights.license) || !str(info.rights.termsUrl) || !nonempty(info.rights.attribution) ||
      !nonempty(info.rights.transformation) || info.rights.redistribution !== true || info.rights.commercialUse !== true) {
    return [null, role + "-pin"];
  }
  return [{ ...info, id: ref.id, locator: ref.locator } as EvidenceRef, null];
}

const scalar = (value: unknown): value is Field["value"] =>
  value === null || nonempty(value) || typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER);

function labelOf(row: Obj, scope: Scope): Label {
  if (row.value === null || ["missing", "unknown", "derived"].includes(String(row.provenance))) return "UNVERIFIED";
  if (row.assignedReview === true && nonempty(row.owner)) return "human-pending";
  if (row.synthetic === true || row.provenance === "synthetic" || row.provenance === "assumed") return "scenario";
  if (row.provenance === "observed") return "observed";
  if (row.provenance === "diagnostic") return "forecast";
  const p = row.projection;
  if (row.provenance === "official-projection" && keys(p, ["issuedOn", "target", "cutoff", "horizon"]) &&
      day(p.issuedOn) && day(p.cutoff) && p.issuedOn <= scope.availableOn && p.cutoff <= scope.availableOn &&
      nonempty(p.target) && nonempty(p.horizon)) return "forecast";
  return "UNVERIFIED";
}

function failureOf(row: Obj, allowed: boolean): string | null {
  if (!allowed || (row.admission !== "denied" && row.admission !== "public") ||
      !provenance.includes(row.provenance as string) || !statuses.includes(row.status as Status) ||
      !originalStates.includes(row.originalState as string | null) || !scalar(row.value) ||
      !str(row.owner) || !str(row.unit) || !str(row.reason) ||
      typeof row.synthetic !== "boolean" || typeof row.assignedReview !== "boolean" ||
      (row.assignedReview === true && !nonempty(row.owner))) return "unsupported";
  if (row.admission === "denied") return "denied";
  if (row.failure === null) return null;
  return typeof row.failure === "string" && Object.hasOwn(reasons, row.failure) ? row.failure : "unsupported";
}

export function emptyResearchPane(state: "unavailable" | "incompatible"): Pane {
  return { version: RESEARCH_VERSION, state, edition: null, header: null, bindingState: "general",
    fields: [], scopes: [], traces: [] };
}

function staleScope(scope: Scope): Scope {
  return { id: scope.id, kind: "case", endpoint: "Case evidence", geography: null, presentation: null,
    exposure: "STALE", eventPeriod: null, availableOn: scope.availableOn, cutoff: null,
    retrievedOn: null, limitation: staleReason };
}

function project(manifest: Obj, doc: unknown, sources: unknown, receipts: unknown, query: ResearchQuery, selectedCase?: string): Pane {
  if (!keys(doc, ["fields", "scopes", "header", "headerSupport"]) || !record(sources) || !record(receipts) ||
      !Array.isArray(doc.fields) || !Array.isArray(doc.scopes) || !Array.isArray(doc.headerSupport) ||
      !doc.headerSupport.every(id) || (doc.header !== null && !isHeader(doc.header))) throw new Error("Invalid research members");
  const pins = new Set(manifest.fieldIds as string[]);
  const scopes = new Map<string, Scope>();
  for (const scope of doc.scopes) {
    if (!isScope(scope) || scope.availableOn > String(manifest.asOf) || scopes.has(scope.id) ||
        !before(scope.retrievedOn, scope.availableOn)) throw new Error("Invalid research scope");
    scopes.set(scope.id, scope);
  }
  const header = doc.header as SpecHeader | null;
  const binding = selectedCase === undefined ? query.binding
    : header?.binding.caseId === selectedCase ? header.binding : null;
  const scopeCutoff = query.asOf;
  const included = (scope: Scope) => scope.availableOn <= scopeCutoff && before(scope.cutoff, scopeCutoff);
  const caseVisible = [...scopes.values()].some((scope) => scope.kind === "case" && included(scope));
  const pane: Pane = { ...emptyResearchPane("unavailable"), state: "available", edition: manifest.edition as string };
  if (binding && caseVisible) {
    pane.bindingState = header && header.cutoff <= scopeCutoff && sameBinding(header.binding, binding) ? "current" : "STALE";
  }
  const visible = new Set<string>(), seen = new Set<string>();
  let restricted = false;
  for (const row of doc.fields as unknown[]) {
    if (!keys(row, ["id", "scopeId", "value", "admission", "assignedReview", "synthetic", "provenance", "status",
      "originalState", "reason", "unit", "owner", "source", "receipt", "failure", "projection"]) ||
        !id(row.id) || seen.has(row.id) || !id(row.scopeId)) throw new Error("Invalid research field inventory");
    const scope = scopes.get(row.scopeId);
    if (!scope) throw new Error("Missing research scope");
    seen.add(row.id);
    if (scope.kind === "case" && !binding) continue;
    if (!included(scope)) {
      restricted = true;
      continue;
    }
    visible.add(scope.id);
    const field: Field = { id: row.id, scopeId: scope.id, traceId: row.id, value: null, label: "UNVERIFIED",
      originalState: null, reason: null, status: null, unit: null, owner: null };
    const trace: Trace = { id: row.id, source: null, receipt: null, snapshot: null, reason: null };
    if (scope.kind === "case" && pane.bindingState !== "current") {
      field.originalState = "STALE";
      field.reason = trace.reason = staleReason;
    } else {
      const [source, sourceFailure] = reference(row.source, manifest.sourcePins as Obj, sources, "source");
      const [receipt, receiptFailure] = reference(row.receipt, manifest.receiptPins as Obj, receipts, "receipt");
      const inputFailure = failureOf(row, pins.has(row.id));
      const failure = inputFailure ?? sourceFailure ?? receiptFailure;
      if (failure) {
        field.reason = trace.reason = reasons[failure];
      } else {
        field.label = labelOf(row, scope);
        field.status = row.status as Status;
        field.originalState = row.originalState as string | null;
        field.unit = row.unit as string | null;
        field.owner = row.owner as string | null;
        field.value = field.label === "UNVERIFIED" ? null : row.value as Field["value"];
        field.reason = field.label === "UNVERIFIED" ? (row.reason as string | null) ?? "Evidence value is unverified." : null;
        trace.source = source;
        trace.receipt = receipt;
        trace.snapshot = scope.cutoff ?? scope.availableOn;
      }
    }
    pane.fields.push(field);
    pane.traces.push(trace);
  }
  if (pane.bindingState === "current") {
    const supported = new Set(pane.fields.filter((field) => field.label !== "UNVERIFIED").map((field) => field.id));
    if (doc.headerSupport.length > 0 && doc.headerSupport.every((key: string) => supported.has(key))) {
      pane.header = header;
    } else {
      // Even an exact tuple needs the supporting, verified case leaves.
      pane.bindingState = "STALE";
      pane.fields.forEach((field, index) => {
        if (scopes.get(field.scopeId)?.kind !== "case") return;
        Object.assign(field, { value: null, label: "UNVERIFIED", status: null, originalState: "STALE",
          reason: staleReason, unit: null, owner: null });
        Object.assign(pane.traces[index], { source: null, receipt: null, snapshot: null, reason: staleReason });
      });
    }
  }
  pane.scopes = [...scopes.values()].filter((scope) => visible.has(scope.id))
    .map((scope) => scope.kind === "case" && pane.bindingState === "STALE" ? staleScope(scope) : scope);
  if (pane.fields.length === 0) return emptyResearchPane("unavailable");
  if (restricted || pane.fields.some((field) => field.label === "UNVERIFIED")) pane.state = "partial";
  return pane;
}

export class MissingResearchPack extends Error {}

export async function readResearch(read: ReadFile, expectedPin: string, query: ResearchQuery, activeBase: string,
  selectedCase?: string): Promise<Pane> {
  if (!keys(query, ["baseDigest", "asOf", "binding"]) || !digest(expectedPin) || !digest(query.baseDigest) ||
      query.baseDigest !== activeBase || !day(query.asOf) || (query.binding !== null && !isBinding(query.binding))) {
    return emptyResearchPane("incompatible");
  }
  let hasManifest = false;
  try {
    const name = "manifest.json";
    const manifestBytes = await read(name, RESEARCH_LIMITS[name]);
    hasManifest = true;
    if (manifestBytes.length > RESEARCH_LIMITS[name] || await sha256(manifestBytes) !== expectedPin) {
      return emptyResearchPane("incompatible");
    }
    const manifest = parse(manifestBytes);
    if (!keys(manifest, ["version", "edition", "asOf", "researchCommit", "compatibleBaseDigests", "files",
      "sourcePins", "receiptPins", "fieldIds"]) || manifest.version !== RESEARCH_VERSION || !id(manifest.edition) ||
      !day(manifest.asOf) || typeof manifest.researchCommit !== "string" || !/^[a-f0-9]{40}$/u.test(manifest.researchCommit) ||
      !Array.isArray(manifest.compatibleBaseDigests) || !manifest.compatibleBaseDigests.every(digest) ||
      !manifest.compatibleBaseDigests.includes(query.baseDigest) || !keys(manifest.files, members) ||
      !record(manifest.sourcePins) || !record(manifest.receiptPins) ||
      ![manifest.sourcePins, manifest.receiptPins].every((pins) => Object.entries(pins).every(([key, pin]) => id(key) && digest(pin))) ||
      !Array.isArray(manifest.fieldIds) || !manifest.fieldIds.every(id) ||
      new Set(manifest.fieldIds).size !== manifest.fieldIds.length) return emptyResearchPane("incompatible");
    const filePins = manifest.files;
    const [doc, sources, receipts] = await Promise.all(members.map(async (member) => {
      const pin = filePins[member];
      if (!keys(pin, ["sizeBytes", "sha256"]) || !digest(pin.sha256) || typeof pin.sizeBytes !== "number" ||
          !Number.isSafeInteger(pin.sizeBytes) || pin.sizeBytes < 1 || pin.sizeBytes > RESEARCH_LIMITS[member]) throw new Error("Invalid file pin");
      const bytes = await read(member, pin.sizeBytes);
      if (bytes.length !== pin.sizeBytes || await sha256(bytes) !== pin.sha256) throw new Error("Invalid research member");
      return member === "NOTICE" ? null : parse(bytes);
    }));
    return project(manifest, doc, sources, receipts, query, selectedCase);
  } catch (error) {
    return emptyResearchPane(!hasManifest && error instanceof MissingResearchPack ? "unavailable" : "incompatible");
  }
}
