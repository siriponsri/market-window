// Dossier edition binding (mw-edition/0.2.0). One edition binds one case and one as-of date to the
// sources, the model manifest, the commercial forecast, the scenarios, the evidence locator sets, the
// unresolved rows and the verifier actions that were available on that date. It is decision support:
// legal_clearance_issued is always the literal false. A stale or invalid binding withholds every result,
// so a screen or an export never mixes records from different editions.
// Design source: RS-ARCH-RESEARCH section 3, flow 5 and the case-binding rule of the three-question plan.

import type { ForecastRecord } from "../forecast/contract.ts";
import type { LocatorPack } from "../locator/contract.ts";

export const EDITION_VERSION = "mw-edition/0.2.0";

/** The same five keys as the case binding in mw-research/1.x. */
export type CaseBinding = { caseId: string; specId: string; version: string; specSha256: string; packetSha256: string };
export const BINDING_KEYS = ["caseId", "specId", "version", "specSha256", "packetSha256"] as const;

export type VerifierAction = { id: string; text: string; status: "open" | "done"; owner: string | null };

export type DossierEdition = {
  version: typeof EDITION_VERSION;
  synthetic: boolean;
  edition_id: string;
  /** ISO date. Nothing dated after it may be bound. */
  as_of: string;
  binding: CaseBinding;
  sources: { id: string; sha256: string; retrieved_on: string; licence: string }[];
  model_manifest: { id: string; version: string; sha256: string; licence: string };
  /** Each id is a ForecastRecord.forecast_id. */
  forecasts: { id: string; issue_date: string }[];
  scenario_ids: string[];
  locator_sets: { id: string; run_date: string }[];
  unresolved_rows: { locator_set_id: string; limitation_id: string; reason: string }[];
  verifier_actions: VerifierAction[];
  legal_clearance_issued: false;
};

export type Check = { ok: true; edition: DossierEdition } | { ok: false; errors: string[] };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const sha = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
// Product licence allowlist from the Three-Question Dossier Plan.
const MODEL_LICENCES = new Set(["apache-2.0", "mit", "cc by 4.0", "cc-by-4.0", "ogl v3"]);
const SYNTHETIC_MODEL_LICENCE = "Synthetic placeholder, not a real model";

export function checkEdition(value: unknown): Check {
  const errors: string[] = [];
  if (!isObject(value)) return { ok: false, errors: ["edition is not an object"] };
  if (value.version !== EDITION_VERSION) errors.push(`version must be ${EDITION_VERSION}`);
  if (typeof value.synthetic !== "boolean") errors.push("synthetic must be a boolean");
  if (!text(value.edition_id)) errors.push("edition_id is missing");
  if (!isDay(value.as_of)) errors.push("as_of must be yyyy-mm-dd");
  if (value.legal_clearance_issued !== false) errors.push("legal_clearance_issued must be false");
  const asOf = isDay(value.as_of) ? value.as_of : null;

  const b = value.binding;
  if (!isObject(b)) errors.push("binding is missing");
  else for (const key of BINDING_KEYS) if (!text(b[key])) errors.push(`binding.${key} is missing`);

  const list = (key: string): unknown[] | null => {
    const v = value[key];
    if (Array.isArray(v)) return v;
    errors.push(`${key} must be an array`);
    return null;
  };
  list("sources")?.forEach((s, i) => {
    if (!isObject(s) || !text(s.id) || !sha(s.sha256) || !isDay(s.retrieved_on) || !text(s.licence)) return void errors.push(`sources[${i}] needs id, a 64-digit sha256, retrieved_on and licence`);
    if (asOf && s.retrieved_on > asOf) errors.push(`sources[${i}] was retrieved after the as-of date`);
  });
  const m = value.model_manifest;
  if (!isObject(m) || !text(m.id) || !text(m.version) || !sha(m.sha256) || !text(m.licence)) errors.push("model_manifest needs id, version, a 64-digit sha256 and licence");
  else if (!MODEL_LICENCES.has(m.licence.trim().toLowerCase()) && !(value.synthetic === true && m.licence === SYNTHETIC_MODEL_LICENCE))
    errors.push("model_manifest licence is not admitted for commercial use");
  list("forecasts")?.forEach((f, i) => {
    if (!isObject(f) || !text(f.id) || !isDay(f.issue_date)) return void errors.push(`forecasts[${i}] needs id and issue_date`);
    if (asOf && f.issue_date > asOf) errors.push(`forecasts[${i}] was issued after the as-of date`);
  });
  const scen = list("scenario_ids");
  if (scen && !scen.every(text)) errors.push("scenario_ids must be non-empty strings");
  const setIds = new Set<string>();
  list("locator_sets")?.forEach((s, i) => {
    if (!isObject(s) || !text(s.id) || !isDay(s.run_date)) return void errors.push(`locator_sets[${i}] needs id and run_date`);
    if (asOf && s.run_date > asOf) errors.push(`locator_sets[${i}] was run after the as-of date`);
    setIds.add(s.id);
  });
  list("unresolved_rows")?.forEach((r, i) => {
    if (!isObject(r) || !text(r.locator_set_id) || !text(r.limitation_id) || !text(r.reason)) return void errors.push(`unresolved_rows[${i}] needs locator_set_id, limitation_id and reason`);
    if (!setIds.has(r.locator_set_id)) errors.push(`unresolved_rows[${i}] names a locator set the edition does not bind`);
  });
  list("verifier_actions")?.forEach((a, i) => {
    if (!isObject(a) || !text(a.id) || !text(a.text) || (a.status !== "open" && a.status !== "done") || (a.owner !== null && !text(a.owner)))
      errors.push(`verifier_actions[${i}] needs id, text, status open or done, and an owner or null`);
  });
  return errors.length ? { ok: false, errors } : { ok: true, edition: value as unknown as DossierEdition };
}

export type Binding = { state: "current"; reasons: [] } | { state: "STALE" | "INVALID"; reasons: string[] };

/**
 * Decide whether the records on screen belong to this edition. Anything but "current" withholds the
 * results. STALE means the edition no longer matches the live case or holds records newer than its
 * as-of date. INVALID means the records do not agree with the edition's own lists.
 */
export function bindEdition(edition: DossierEdition, ctx: { current: CaseBinding; forecast: ForecastRecord | null; pack: LocatorPack | null }): Binding {
  const stale: string[] = [];
  const invalid: string[] = [];
  for (const key of BINDING_KEYS) if (edition.binding[key] !== ctx.current[key]) stale.push(`The case binding differs from the live case in ${key}.`);

  const f = ctx.forecast;
  if (f) {
    if (f.issue_date > edition.as_of) stale.push("The forecast was issued after the edition as-of date.");
    if (!edition.forecasts.some(({ id, issue_date }) => id === f.forecast_id && issue_date === f.issue_date))
      invalid.push("The forecast ID and issue date do not match a forecast this edition binds.");
    const used = new Set(f.fields.flatMap((fl) => fl.values.map((v) => v.scenario_id).filter((s): s is string => !!s)));
    for (const id of used) if (!edition.scenario_ids.includes(id)) invalid.push(`Scenario ${id} is used by the forecast but not bound by the edition.`);
    for (const s of f.sources) {
      if (s.retrieved_on > edition.as_of) stale.push(`Source ${s.id} was retrieved after the edition as-of date.`);
      if (!edition.sources.some(({ id, retrieved_on }) => id === s.id && retrieved_on === s.retrieved_on))
        invalid.push(`Source ${s.id} and its retrieval date are not bound by the edition.`);
    }
  } else invalid.push("The edition binds a forecast that is not available.");

  const p = ctx.pack;
  if (p) {
    if (!edition.locator_sets.some((s) => s.id === p.claim.id && s.run_date === p.meta.run_date))
      invalid.push("The locator set ID and run date do not match a set this edition binds.");
    if (p.meta.run_date > edition.as_of) stale.push("The locator set was run after the edition as-of date.");
    const open = p.claim.limitations.filter((l) => l.status === "UNRESOLVED_LIMITATION").map((l) => l.id).sort();
    const listed = edition.unresolved_rows.filter((r) => r.locator_set_id === p.claim.id).map((r) => r.limitation_id).sort();
    if (open.length !== listed.length || open.some((id, i) => id !== listed[i]))
      invalid.push("The unresolved rows of the edition differ from the unresolved limitations in the locator set.");
  } else invalid.push("The edition binds a locator set that is not available.");

  if (stale.length) return { state: "STALE", reasons: [...stale, ...invalid] };
  if (invalid.length) return { state: "INVALID", reasons: invalid };
  return { state: "current", reasons: [] };
}
