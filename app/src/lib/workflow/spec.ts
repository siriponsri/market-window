import { parseDay } from "../dates.ts";
import { sha256 } from "../packReader.ts";

export interface SpecIdentity {
  readonly caseId: string;
  readonly specId: string;
  readonly version: string;
}

export interface SpecRef extends SpecIdentity {
  readonly specSha256: string;
}

export interface Binding extends SpecRef {
  readonly packetSha256: string;
}

export interface Presentation {
  readonly ingredient: string | null;
  readonly strength: string | null;
  readonly dosageForm: string | null;
  readonly route: string | null;
}

const FIELDS = [
  "presentation.ingredient", "presentation.strength", "presentation.dosageForm",
  "presentation.route", "jurisdiction", "channel", "cutoff",
] as const;

export type SpecField = (typeof FIELDS)[number];

interface Scope {
  readonly presentation: Presentation;
  readonly jurisdiction: string | null;
  readonly channel: string | null;
  readonly cutoff: string | null;
}

export interface SpecScope extends Scope {
  readonly owners?: Readonly<Partial<Record<SpecField, string>>>;
}

export interface SpecInput extends SpecIdentity, SpecScope {}

interface DisplayScope extends Scope {
  readonly missingOwners: readonly { readonly field: SpecField; readonly owner: string | null }[];
}

export interface SharedSpec extends SpecRef, DisplayScope {}
export interface SpecHeader extends Binding, DisplayScope {}

export type BindingState = "current" | "STALE";

export interface BoundArtifact<T> {
  readonly id: string;
  readonly binding: Binding;
  readonly state: string;
  readonly value: T;
}

export interface ArtifactView<T> extends BoundArtifact<T | null> {
  readonly bindingState: BindingState;
  readonly originalState: string;
}

export type EvaluatorReturnDecision =
  | { accepted: true }
  | { accepted: false; reason: "STALE_BINDING" };

const isText = (value: unknown): value is string =>
  typeof value === "string" && !/[\uD800-\uDFFF]/u.test(value) &&
  /[^\p{White_Space}\p{Cc}\u200B\uFEFF]/u.test(value);

const known = (value: string | null | undefined): string | null => isText(value) ? value : null;

const isDigest = (value: unknown): value is string =>
  typeof value === "string" && value.length === 64 && !/[^0-9a-f]/.test(value);

function identity({ caseId, specId, version }: SpecIdentity): SpecIdentity {
  if (![caseId, specId, version].every(isText)) throw new TypeError("Invalid spec identity.");
  return { caseId, specId, version };
}

function scopeFields(scope: Scope): readonly (string | null)[] {
  const { ingredient, strength, dosageForm, route } = scope.presentation;
  return [ingredient, strength, dosageForm, route, scope.jurisdiction, scope.channel, scope.cutoff];
}

function displayScope(scope: SpecScope): DisplayScope {
  const cutoff = known(scope.cutoff);
  if (cutoff !== null && (cutoff.length !== 10 || !parseDay(cutoff))) {
    throw new TypeError("Invalid spec cutoff.");
  }
  const fields = {
    presentation: {
      ingredient: known(scope.presentation.ingredient),
      strength: known(scope.presentation.strength),
      dosageForm: known(scope.presentation.dosageForm),
      route: known(scope.presentation.route),
    },
    jurisdiction: known(scope.jurisdiction),
    channel: known(scope.channel),
    cutoff,
  };
  const values = scopeFields(fields);
  return {
    ...fields,
    missingOwners: FIELDS.flatMap((field, index) =>
      values[index] === null ? [{ field, owner: known(scope.owners?.[field]) }] : []),
  };
}

/** Seal a Market Window spec. The versioned tuple defines canonical UTF-8 bytes in both readers. */
export async function sealSpec(input: SpecInput): Promise<SharedSpec> {
  const id = identity(input);
  const scope = displayScope(input);
  const canonical = [
    "mw-shared-spec/1", id.caseId, id.specId, id.version, scopeFields(scope),
    scope.missingOwners.map(({ field, owner }) => [field, owner]),
  ];
  const specSha256 = await sha256(new TextEncoder().encode(JSON.stringify(canonical)));
  return { ...id, specSha256, ...scope };
}

/** Project a reference and scope already verified together by the local edition reader. */
export function projectSealedSpec(reference: SpecRef, scope: SpecScope): SharedSpec {
  if (!isDigest(reference.specSha256)) throw new TypeError("Invalid spec digest.");
  return { ...identity(reference), specSha256: reference.specSha256, ...displayScope(scope) };
}

function validRef(ref: SpecRef): boolean {
  return [ref.caseId, ref.specId, ref.version].every(isText) && isDigest(ref.specSha256);
}

function sameSpec(left: SpecRef, right: SpecRef): boolean {
  return left.caseId === right.caseId && left.specId === right.specId &&
    left.version === right.version && left.specSha256 === right.specSha256;
}

function bindingOf({ caseId, specId, version, specSha256, packetSha256 }: Binding): Binding {
  return { caseId, specId, version, specSha256, packetSha256 };
}

/** Attach a verified packet reference carrying its own spec identity and digest. */
export function bindSpec(spec: SharedSpec, packet: Binding): SpecHeader | null {
  if (!validRef(spec) || !sameSpec(spec, packet) || !isDigest(packet.packetSha256)) return null;
  const { presentation, jurisdiction, channel, cutoff, missingOwners } = spec;
  return {
    ...bindingOf(packet), presentation: { ...presentation }, jurisdiction, channel, cutoff,
    missingOwners: missingOwners.map((item) => ({ ...item })),
  };
}

/** The current binding comes from the selected case and packet, independent of the candidate. */
export function bindingState(candidate: Binding | null, current: Binding | null): BindingState {
  return candidate && current && validRef(current) && sameSpec(candidate, current) &&
    isDigest(current.packetSha256) && candidate.packetSha256 === current.packetSha256
    ? "current" : "STALE";
}

export function bindArtifact<T>(binding: Binding, id: string, state: string, value: T): BoundArtifact<T> {
  if (!validRef(binding) || !isDigest(binding.packetSha256) || !isText(id) || !isText(state)) {
    throw new TypeError("Invalid artifact binding, ID or state.");
  }
  return { id, binding: bindingOf(binding), state, value };
}

export function projectArtifact<T>(artifact: BoundArtifact<T>, current: Binding | null): ArtifactView<T> {
  const { id, binding, state: originalState, value } = artifact;
  const freshness = originalState === "STALE" ? "STALE" : bindingState(binding, current);
  return {
    id, binding: bindingOf(binding), originalState, bindingState: freshness,
    state: freshness === "STALE" ? "STALE" : originalState,
    value: freshness === "STALE" ? null : value,
  };
}

/** Call at admission, using the current binding from the same transaction as the write. */
export function checkEvaluatorReturn(candidate: Binding | null, current: Binding | null): EvaluatorReturnDecision {
  return bindingState(candidate, current) === "current" ? { accepted: true }
    : { accepted: false, reason: "STALE_BINDING" };
}

