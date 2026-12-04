// Evidence locator payload (mw-locator/0.1.0). Study R will emit one pack per patent claim: the claim
// split into limitations and, for each limitation, ranked candidate passages from cited prior art with
// locators. A limitation with no supported passage is UNRESOLVED_LIMITATION. The pack is decision
// support for qualified counsel. It never carries a legal conclusion, so legal_clearance_issued is the
// literal false and the reader rejects anything else.

export const LOCATOR_VERSION = "mw-locator/0.1.0";

export type LimitationStatus = "RESOLVED_CANDIDATE" | "UNRESOLVED_LIMITATION";
export const STATUSES: readonly LimitationStatus[] = ["RESOLVED_CANDIDATE", "UNRESOLVED_LIMITATION"];

export const LOCATOR_KINDS = ["paragraph", "passage", "claim", "figure", "column_line"] as const;
export type LocatorKind = (typeof LOCATOR_KINDS)[number];

export type Passage = {
  doc_id: string;
  locator: { kind: LocatorKind; id: string };
  /** Short quoted text, as it appears in the source. Never a paraphrase. */
  quote: string;
  /** 1 is the best candidate for this limitation. Ranks are unique and ascending. */
  rank: number;
  source_dataset: string;
  licence: string;
};

export type Limitation = {
  id: string;
  index: number;
  text: string;
  status: LimitationStatus;
  passages: Passage[];
};

export type LocatorPack = {
  version: typeof LOCATOR_VERSION;
  /** True for invented placeholder text. The view shows a visible notice for it. */
  synthetic: boolean;
  claim: { id: string; text: string; limitations: Limitation[] };
  meta: {
    method_version: string;
    /** ISO date, yyyy-mm-dd. */
    run_date: string;
    legal_clearance_issued: false;
  };
};

export type Check = { ok: true; pack: LocatorPack } | { ok: false; errors: string[] };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

/** Shape and invariant check before any value reaches the screen. Collects every problem. */
export function checkLocatorPack(value: unknown): Check {
  const errors: string[] = [];
  if (!isObject(value)) return { ok: false, errors: ["pack is not an object"] };
  if (value.version !== LOCATOR_VERSION) errors.push(`version must be ${LOCATOR_VERSION}`);
  if (typeof value.synthetic !== "boolean") errors.push("synthetic must be a boolean");

  const meta = value.meta;
  if (!isObject(meta)) errors.push("meta is missing");
  else {
    if (!text(meta.method_version)) errors.push("meta.method_version is missing");
    if (typeof meta.run_date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(meta.run_date)) errors.push("meta.run_date must be yyyy-mm-dd");
    if (meta.legal_clearance_issued !== false) errors.push("meta.legal_clearance_issued must be false");
  }

  const claim = value.claim;
  if (!isObject(claim)) errors.push("claim is missing");
  else {
    if (!text(claim.id)) errors.push("claim.id is missing");
    if (!text(claim.text)) errors.push("claim.text is missing");
    if (!Array.isArray(claim.limitations) || claim.limitations.length === 0) errors.push("claim.limitations must be a non-empty array");
    else {
      const seen = new Set<string>();
      claim.limitations.forEach((lim, i) => {
        const at = `limitations[${i}]`;
        if (!isObject(lim)) return void errors.push(`${at} is not an object`);
        if (!text(lim.id)) errors.push(`${at}.id is missing`);
        else if (seen.has(lim.id)) errors.push(`${at}.id ${lim.id} is repeated`);
        else seen.add(lim.id);
        if (lim.index !== i + 1) errors.push(`${at}.index must be ${i + 1}`);
        if (!text(lim.text)) errors.push(`${at}.text is missing`);
        if (!STATUSES.includes(lim.status as LimitationStatus)) errors.push(`${at}.status is not in the closed set`);
        if (!Array.isArray(lim.passages)) return void errors.push(`${at}.passages must be an array`);
        if (lim.status === "UNRESOLVED_LIMITATION" && lim.passages.length > 0) errors.push(`${at} is unresolved but lists passages`);
        if (lim.status === "RESOLVED_CANDIDATE" && lim.passages.length === 0) errors.push(`${at} is resolved but lists no passage`);
        lim.passages.forEach((p, j) => {
          const pa = `${at}.passages[${j}]`;
          if (!isObject(p)) return void errors.push(`${pa} is not an object`);
          if (!text(p.doc_id)) errors.push(`${pa}.doc_id is missing`);
          const loc = p.locator;
          if (!isObject(loc) || !LOCATOR_KINDS.includes(loc.kind as LocatorKind) || !text(loc.id)) errors.push(`${pa}.locator needs a known kind and an id`);
          if (!text(p.quote)) errors.push(`${pa}.quote is missing`);
          if (p.rank !== j + 1) errors.push(`${pa}.rank must be ${j + 1} (ranks are unique and ascending from 1)`);
          if (!text(p.source_dataset)) errors.push(`${pa}.source_dataset is missing`);
          if (!text(p.licence)) errors.push(`${pa}.licence is missing`);
        });
      });
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, pack: value as unknown as LocatorPack };
}

export const unresolvedCount = (pack: LocatorPack): number =>
  pack.claim.limitations.filter((l) => l.status === "UNRESOLVED_LIMITATION").length;
