// Web pack reader. It mirrors crates/mw-pack (pack v1): verify bytes against a trusted manifest
// SHA-256, parse the same bytes, close every object, and refuse any reveal-only field.

export class PackError extends Error {}

export type ReadFile = (name: string, maxBytes: number) => Promise<Uint8Array>;

export interface Evidence {
  claim_id: string;
  source_id: string;
  locator: string;
  role: "observed" | "model_output";
  verification: "hash_matched" | "synthetic";
}
export interface Source {
  source_id: string;
  member: string;
  edition: string;
  issuer: string;
  canonical_url: string | null;
  published_on: string;
  retrieved_on: string;
  evidence_through: string;
  sha256: string;
}
export interface Horizon {
  months: number;
  ends_on: string;
}
export interface Metadata {
  schema_version: number;
  kind: "track_a" | "historical_fixture" | "replay";
  release_id: string;
  release_version: string;
  cutoff: string;
  jurisdiction: string;
  endpoint: string;
  outcome_status: string;
  horizons: Horizon[];
  freeze: { tag: string; archive_sha256: string; freeze_sha256: string; release_sha256: string } | null;
  sources: Source[];
}
export interface RightsEntry {
  id: string;
  fields: string[];
  license: string;
  terms_url: string;
  attribution: string;
  redistribution: boolean;
  commercial_use: boolean;
}
export interface Rights {
  fields: RightsEntry[];
  exclusions: RightsEntry[];
}
export interface Identity {
  drug_id: string;
  active_moiety_unii: string[];
  normalized_names: string[];
  nda_ids: string[];
  salt: null;
  route: null;
  form: null;
  strength: null;
  evidence: { roster: Evidence; applications: Evidence };
}
export interface ModelClaim {
  native: number;
  calibrated: number;
  inclusion_probability: number;
  evidence: Evidence;
}
export interface ForecastRow {
  drug_id: string;
  claims: { b1: ModelClaim; m1: ModelClaim; m3: ModelClaim };
}
export interface Forecast {
  horizon_months: number;
  rows: ForecastRow[];
}
export interface QueueSlot {
  drug_id: string;
  rank: number;
  inclusion_probability: number;
}
export interface Queue {
  arm: string;
  horizon_months: number;
  capacity: number;
  slots: QueueSlot[];
}
export interface SubstanceNames {
  unii: string;
  preferred_name: string;
  preferred_line: number;
  synonyms: { name: string; line: number }[];
}
export interface NameCatalog {
  source: Source;
  archive_sha256: string;
  rows: SubstanceNames[];
}
export interface ReplayCase {
  drug_id: string;
  display_name: string;
  listed_products: string[];
  listed_us_patent: string;
  products_evidence: Evidence;
  patent_evidence: Evidence;
}
export interface ReplaySource {
  source: Source;
  rights: RightsEntry;
  evidence: Evidence;
}
export interface ReplayReveal {
  schema_version: number;
  default_manifest_sha256: string;
  release_id: string;
  drug_id: string;
  horizon_months: number;
  classification: "miss" | "catch" | "false_alarm";
  first_final_anda_date: string | null;
  development_rank: number;
  development_queue_size: number;
  sources: ReplaySource[];
}
interface Projection {
  manifestSha256: string;
  metadata: Metadata;
  rights: Rights;
}
export interface ReplayPack extends Projection {
  cases: ReplayCase[];
}
export interface Pack extends Projection {
  metadata: Metadata & { kind: "track_a" | "historical_fixture" };
  names: NameCatalog | null;
  namesByUnii: Map<string, SubstanceNames>;
  identities: Identity[];
  forecasts: [Forecast, Forecast];
  queues: [Queue, Queue];
  /** Competition rank per drug for each horizon, M3 native score descending. */
  m3Ranks: [Map<string, number>, Map<string, number>];
  /** Identity index by drug ID. Forecast rows share the identity order. */
  index: Map<string, number>;
}

const MAX_MANIFEST = 16 * 1024;
const MAX_MEMBER = 8 * 1024 * 1024;
const MAX_TOTAL = 32 * 1024 * 1024;
const TRACK_A_CUTOFF = "2026-11-27";
const TRACK_A_PUBLISHED = "2026-11-28";
const DOI = "https://doi.org/10.5281/zenodo.24629100";
const ARCHIVE_SHA = "acb533afb45f34f40d2ece2b97bc72b2b08fc3f6919fd73e1eb7064bf6e8049a";
const RELEASE_SHA = "879d27d9e60fb141d0e46ec2bc17aad3de61938460e678e7178841a8d2ca6d76";
const FREEZE_SHA = "8a78b318a8791649edbee2daab12a4db2d8aa72e33758cd27ae2145a9114c38d";
const SOURCES: [string, string, string][] = [
  ["roster", "roster.jsonl", "31d35d30854006586bf0e9642e6b4abb5f11def7b3da2138599323292173597c"],
  ["identity", "identity.json", "00d821207939472eed783771b3d60dc4a1a2493ec32e591f671a69f0c6b846a9"],
  ["b1", "B1_predictions.jsonl", "03512b32026d929e8cdcce2a352bfbdafef0d90473330e7177b6e6ca36346c13"],
  ["m1", "M1_predictions.jsonl", "a89086db767ba27e8c15927138c6c2eff2d0b52217679f0bee89c18b9997edd0"],
  ["m3", "M3_predictions.jsonl", "cee7d7a4f77dd57424b7420ccb5c7b5c48dda68a067242bebe52fee45598d410"],
];
export const MEMBERS = [
  "pack.json",
  "rights.json",
  "identities.json",
  "roster.jsonl",
  "forecast-12.json",
  "forecast-24.json",
  "queue-12.json",
  "queue-24.json",
  "LICENSE",
  "NOTICE",
  "SOURCE-RECIPES.md",
] as const;

/** Keys that exist only in a reveal payload or describe a later outcome. */
const REVEAL_ONLY = /^(first_final_.*|anda.*|reveal.*|outcome|outcome_(date|source|event|id).*|later_.*|classification|development_rank|development_queue_size|default_manifest_sha256)$/i;

function require(condition: boolean, message: string): asserts condition {
  if (!condition) throw new PackError(message);
}

export async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

const sameStrings = (a: string[], b: string[]) => a.length === b.length && a.every((value, i) => value === b[i]);

const isDigest = (text: unknown): boolean => typeof text === "string" && /^[0-9a-f]{64}$/.test(text);

function parseJson(bytes: Uint8Array, name: string): unknown {
  let source: string;
  let value: unknown;
  try {
    // ignoreBOM keeps a BOM in the text so JSON.parse rejects it, as serde_json does.
    source = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    value = JSON.parse(source);
  } catch {
    throw new PackError(`Invalid JSON: ${name}`);
  }
  // JSON.parse overwrites duplicate keys and accepts unpaired surrogate escapes.
  // Check tokens after parsing, when their JSON syntax is already known to be valid.
  const containers: (Set<string> | null)[] = [];
  for (const match of source.matchAll(/"(?:[^"\\]|\\.)*"(\s*:)?|[{}\[\]]/gu)) {
    switch (match[0]) {
      case "{": containers.push(new Set()); break;
      case "[": containers.push(null); break;
      case "}":
      case "]": containers.pop(); break;
      default: {
        const text: string = JSON.parse(match[1] ? match[0].slice(0, -match[1].length) : match[0]);
        require(!/[\uD800-\uDFFF]/u.test(text), `Invalid JSON string in ${name}`);
        if (match[1]) {
          const keys = containers.at(-1)!;
          require(!keys.has(text), `Duplicate field in ${name}: ${text}`);
          keys.add(text);
        }
      }
    }
  }
  return value;
}

/** Refuse a reveal-only field anywhere in a parsed member, before any schema check. */
function refuseRevealFields(value: unknown, name: string): void {
  if (Array.isArray(value)) {
    for (const item of value) refuseRevealFields(item, name);
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      require(!REVEAL_ONLY.test(key), `Reveal-only field refused in ${name}: ${key}`);
      refuseRevealFields(child, name);
    }
  }
}

// ---- closed-schema validators (serde deny_unknown_fields) ----
type V = (x: unknown, path: string) => void;
const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const str: V = (x, p) => require(typeof x === "string", `Expected string at ${p}`);
const uint = (max: number): V => (x, p) =>
  require(typeof x === "number" && Number.isSafeInteger(x) && x >= 0 && x <= max, `Expected unsigned integer at ${p}`);
const int: V = (x, p) => require(Number.isInteger(x), `Expected integer at ${p}`);
const num: V = (x, p) => require(typeof x === "number" && Number.isFinite(x), `Expected number at ${p}`);
const bool: V = (x, p) => require(typeof x === "boolean", `Expected boolean at ${p}`);
const nul: V = (x, p) => require(x === null, `Expected null at ${p}`);
const nullable = (v: V): V => (x, p) => (x === null ? undefined : v(x, p));
const oneOf = (...values: string[]): V => (x, p) =>
  require(typeof x === "string" && values.includes(x), `Unexpected value at ${p}`);
const arr = (v: V): V => (x, p) => {
  require(Array.isArray(x), `Expected array at ${p}`);
  x.forEach((item, i) => v(item, `${p}[${i}]`));
};
const obj = (spec: Record<string, V>): V => (x, p) => {
  require(isObject(x), `Expected object at ${p}`);
  const keys = Object.keys(x);
  for (const key of keys) require(Object.hasOwn(spec, key), `Unknown field at ${p}: ${key}`);
  for (const key of Object.keys(spec)) require(Object.hasOwn(x, key), `Missing field at ${p}: ${key}`);
  for (const key of keys) spec[key](x[key], `${p}.${key}`);
};

const evidenceV = obj({
  claim_id: str,
  source_id: str,
  locator: str,
  role: oneOf("observed", "model_output"),
  verification: oneOf("hash_matched", "synthetic"),
});
const sourceV = obj({
  source_id: str,
  member: str,
  edition: str,
  issuer: str,
  canonical_url: nullable(str),
  published_on: str,
  retrieved_on: str,
  evidence_through: str,
  sha256: str,
});
const rightsEntryV = obj({
  id: str,
  fields: arr(str),
  license: str,
  terms_url: str,
  attribution: str,
  redistribution: bool,
  commercial_use: bool,
});
const claimV = obj({ native: num, calibrated: num, inclusion_probability: num, evidence: evidenceV });
const filePinV = obj({ sha256: str, size_bytes: uint(MAX_MEMBER) });
const REPLAY_MEMBERS = ["pack.json", "rights.json", "LICENSE", "replay.json"];
const ALLOWED_MEMBERS = new Set<string>([...MEMBERS, "names.json", "replay.json"]);
const REPLAY_MEMBER_PINS = {
  "pack.json": "902312bcf6e62ed108bbf928b920bb48f0764f8fdeee7ce24daeb8802cdc5c1c",
  "replay.json": "6618f299eeb39b0db7bc9a28521c01f74810c39d555b35fe53aba37f8452f0f4",
  "rights.json": "81c5610b944da514d9bc4b6308f4c4d955f4520adb1112e7bd6b67095996799b",
  "LICENSE": "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30",
};
const manifestV: V = obj({
  schema_version: uint(255),
  files: (x, p) => {
    require(isObject(x), `Expected object at ${p}`);
    for (const key of Object.keys(x)) {
      require(ALLOWED_MEMBERS.has(key), `Unknown field at ${p}: ${key}`);
      filePinV(x[key], `${p}.${key}`);
    }
    for (const key of ["pack.json", "rights.json", "LICENSE"]) {
      require(Object.hasOwn(x, key), `Missing field at ${p}: ${key}`);
    }
  },
});
const metadataV = obj({
  schema_version: int,
  kind: oneOf("track_a", "historical_fixture", "replay"),
  release_id: str,
  release_version: str,
  cutoff: str,
  jurisdiction: str,
  endpoint: str,
  outcome_status: str,
  horizons: arr(obj({ months: int, ends_on: str })),
  freeze: nullable(obj({ tag: str, archive_sha256: str, freeze_sha256: str, release_sha256: str })),
  sources: arr(sourceV),
});
const rightsV = obj({ fields: arr(rightsEntryV), exclusions: arr(rightsEntryV) });
const identityV = obj({
  drug_id: str,
  active_moiety_unii: arr(str),
  normalized_names: arr(str),
  nda_ids: arr(str),
  salt: nul,
  route: nul,
  form: nul,
  strength: nul,
  evidence: obj({ roster: evidenceV, applications: evidenceV }),
});
const forecastV = obj({
  horizon_months: int,
  rows: arr(obj({ drug_id: str, claims: obj({ b1: claimV, m1: claimV, m3: claimV }) })),
});
const queueV = obj({
  arm: str,
  horizon_months: int,
  capacity: int,
  slots: arr(obj({ drug_id: str, rank: int, inclusion_probability: num })),
});
const rosterRowV = obj({ key: str, horizon_months: int, t0: str });

// ---- semantic checks ported from crates/mw-pack/src/lib.rs ----
function roundtripDay(value: string): [number, number, number] | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8));
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const last = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (!last || year === 0 || day < 1 || day > last) return null;
  return [year, month, day];
}
const semver = (v: string): boolean =>
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(v);
const pad = (n: number, w: number) => String(n).padStart(w, "0");

function verifyDates(s: Source): void {
  require(
    [s.evidence_through, s.published_on, s.retrieved_on].every((d) => roundtripDay(d) !== null) &&
      s.evidence_through <= s.published_on &&
      s.published_on <= s.retrieved_on,
    `Invalid source dates: ${s.source_id}`,
  );
}

function verifyMetadata(meta: Metadata): number {
  const parts = roundtripDay(meta.cutoff);
  require(parts !== null, "Invalid forecast cutoff");
  const [year, month, day] = parts;
  require(
    meta.schema_version === 1 &&
      semver(meta.release_version) &&
      meta.jurisdiction === "US" &&
      meta.endpoint === "first_final_us_generic_approval",
    "Unsupported pack metadata",
  );
  const monthsList = meta.kind === "replay" ? [24] : [12, 24];
  require(meta.horizons.length === monthsList.length, "Invalid horizon inventory");
  monthsList.forEach((months, i) => {
    const expected = `${pad(year + months / 12, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
    const h = meta.horizons[i];
    require(h.months === months && h.ends_on === expected && roundtripDay(h.ends_on) !== null, "Invalid horizon endpoint");
  });
  if (meta.kind === "replay") {
    require(meta.sources.length === 1, "Unexpected replay default source inventory");
    const source = meta.sources[0];
    verifyDates(source);
    require(
      meta.release_id === "replay-20140101" && meta.release_version === "1.0.0" &&
      meta.cutoff === "2014-01-01" && meta.outcome_status === "historical_replay" &&
      meta.freeze === null && source.published_on <= meta.cutoff && source.source_id === "orange-book-2013-08",
      "Invalid replay edition or default source date",
    );
    return 0;
  }
  const trackA = meta.kind === "track_a";
  if (trackA) {
    const f = meta.freeze;
    require(f !== null, "Missing Track A freeze");
    require(
      meta.release_id === "track-a-20261127" &&
        meta.cutoff === TRACK_A_CUTOFF &&
        meta.outcome_status === "pending" &&
        ["1.0.0", "1.1.0"].includes(meta.release_version) &&
        f.tag === "loe-track-a-freeze-20261127" &&
        f.archive_sha256 === ARCHIVE_SHA &&
        f.release_sha256 === RELEASE_SHA &&
        f.freeze_sha256 === FREEZE_SHA,
      "Unexpected Track A freeze or release",
    );
  } else {
    require(
      meta.release_id === "fictional-replay" && meta.outcome_status === "historical_replay" && meta.freeze === null,
      "Invalid fictional replay metadata",
    );
  }
  // Only the five admitted default sources may exist. A later outcome source is refused here.
  require(meta.sources.length === SOURCES.length, "Unexpected default source inventory");
  SOURCES.forEach(([id, member, pin], i) => {
    const s = meta.sources[i];
    verifyDates(s);
    require(
      s.source_id === id &&
        s.member === member &&
        s.edition === (trackA ? "1.0.0" : meta.release_version) &&
        s.evidence_through <= meta.cutoff &&
        isDigest(s.sha256),
      `Invalid or post-cutoff default source: ${id}`,
    );
    if (trackA) {
      require(
        s.sha256 === pin &&
          s.canonical_url === DOI &&
          s.published_on === TRACK_A_PUBLISHED &&
          s.issuer === "Patent-to-Pilot / LOE-Bench",
        `Unpinned Track A source: ${id}`,
      );
    } else {
      require(
        s.published_on <= meta.cutoff &&
          s.canonical_url === null &&
          s.issuer === "Market Window fictional fixture",
        `Invalid default fixture source: ${id}`,
      );
    }
  });
  return trackA ? 651 : 5;
}

function verifyRights(rights: Rights, trackA: boolean, named: boolean): void {
  const rules: [string, string, string][] = [
    [
      "project",
      "pack.json#metadata roster.jsonl#* identities.json#drug_id identities.json#evidence forecast-*.json#* queue-*.json#*",
      "Apache-2.0",
    ],
    [
      "identity",
      "identities.json#active_moiety_unii identities.json#normalized_names identities.json#nda_ids",
      trackA ? "CC0-1.0 AND Apache-2.0" : "Apache-2.0",
    ],
    [
      "unknown",
      "identities.json#salt identities.json#route identities.json#form identities.json#strength",
      "Apache-2.0",
    ],
    [
      "documentation",
      "pack.json#sources rights.json#* manifest.json#* LICENSE#* NOTICE#* SOURCE-RECIPES.md#*",
      "Apache-2.0",
    ],
  ];
  require(rights.fields.length === rules.length + Number(named), "Incomplete rights coverage");
  rules.forEach(([id, fields, license], i) => {
    const e = rights.fields[i];
    const terms = id === "identity" && trackA ? DOI : "https://www.apache.org/licenses/LICENSE-2.0";
    require(
      e.id === id &&
        sameStrings(e.fields, fields.split(" ")) &&
        e.license === license &&
        e.terms_url === terms &&
        e.attribution.trim() !== "" &&
        e.redistribution &&
        e.commercial_use,
      `Invalid field rights: ${id}`,
    );
  });
  if (named) {
    const e = rights.fields[rules.length];
    require(e.id === "fda-unii-names" && e.fields.length === 1 && e.fields[0] === "names.json#*" &&
      e.license === "Public Domain and CC0-1.0" && e.terms_url === "https://open.fda.gov/data/unii/" &&
      e.attribution === "US FDA Global Substance Registration System." && e.redistribution && e.commercial_use,
    "Invalid FDA UNII names rights");
  }
  require(rights.exclusions.length === 1, "Missing rights exclusion");
  const x = rights.exclusions[0];
  require(
    x.id === "nber" &&
      sameStrings(x.fields, ["raw_archive", "derived_fields"]) &&
      x.license === "NBER site terms" &&
      x.terms_url === "https://www.nber.org/terms-and-conditions" &&
      x.attribution.trim() !== "" &&
      !x.redistribution &&
      !x.commercial_use,
    "Invalid NBER exclusion",
  );
}

function verifyEvidence(e: Evidence, claim: string, source: string, locator: string, role: string, kind: string): void {
  const state = kind === "track_a" ? "hash_matched" : "synthetic";
  require(
    e.claim_id === claim && e.source_id === source && e.locator === locator && e.role === role && e.verification === state,
    `Invalid evidence reference for ${claim}`,
  );
}

const isName = (key: string): boolean =>
  key.length > 0 && key.length <= 128 && key.trim() === key && /^[A-Z0-9 ]+$/.test(key);

function verifyIdentity(row: Identity, line: number, kind: string): void {
  const key = row.drug_id;
  const names: string[] = [];
  const uniis: string[] = [];
  for (const part of key.split("|")) {
    if (part.startsWith("U:")) {
      const unii = part.slice(2);
      require(/^[0-9A-Z]{10}$/.test(unii), `Invalid UNII in ${key}`);
      uniis.push(unii);
    } else {
      const name = part.startsWith("E:") ? part.slice(2) : part;
      require(isName(name), `Invalid identity name in ${key}`);
      names.push(name);
    }
  }
  require(
    sameStrings(row.normalized_names, names) && sameStrings(row.active_moiety_unii, uniis),
    `Identity components disagree with key: ${key}`,
  );
  require(
    row.nda_ids.every((id, i) => /^NDA\d{6}$/.test(id) && (i === 0 || row.nda_ids[i - 1] < id)),
    `Invalid frozen NDA references: ${key}`,
  );
  verifyEvidence(row.evidence.roster, `roster/${key}`, "roster", `line:${line}`, "observed", kind);
  verifyEvidence(row.evidence.applications, `identity/${key}`, "identity", `/roster_nda_ids/${key}`, "observed", kind);
}

type Arm = "b1" | "m1" | "m3";
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function verifyArm(forecast: Forecast, arm: Arm, capacity: number): { slots: QueueSlot[]; ranks: Map<string, number> } {
  const ranked = forecast.rows.map((row) => ({ key: row.drug_id, claim: row.claims[arm] }));
  ranked.sort((a, b) => b.claim.native - a.claim.native || cmp(a.key, b.key));
  const slots: QueueSlot[] = [];
  const ranks = new Map<string, number>();
  let above = 0;
  for (let i = 0; i < ranked.length; ) {
    let j = i;
    while (j < ranked.length && ranked[j].claim.native === ranked[i].claim.native) j++;
    const size = j - i;
    const weight = Math.min(Math.max(capacity - above, 0), size) / size;
    for (const { key, claim } of ranked.slice(i, j)) {
      require(claim.inclusion_probability === weight, `Invalid ${arm} queue weight: ${key}`);
      ranks.set(key, above + 1);
      if (weight > 0) slots.push({ drug_id: key, rank: above + 1, inclusion_probability: weight });
    }
    above += size;
    i = j;
  }
  return { slots, ranks };
}

async function readMember(read: ReadFile, name: string, cap: number): Promise<Uint8Array> {
  const bytes = await read(name, cap);
  require(bytes.length <= cap, `File exceeds size limit: ${name}`);
  return bytes;
}

/**
 * Open and verify a pack. `pins` is the trusted allow-list of manifest SHA-256 values, obtained
 * independently of the pack bytes (the app ships it in pins.json).
 */
async function openProjection(read: ReadFile, pins: readonly string[]) {
  const manifestBytes = await readMember(read, "manifest.json", MAX_MANIFEST);
  const manifestSha = await sha256(manifestBytes);
  require(pins.includes(manifestSha), "Trusted manifest SHA-256 mismatch");
  const manifestJson = parseJson(manifestBytes, "manifest.json");
  manifestV(manifestJson, "manifest");
  const manifest = manifestJson as { schema_version: number; files: Record<string, { sha256: string; size_bytes: number }> };
  require(manifest.schema_version === 1, "Unsupported manifest version");

  const bytes = new Map<string, Uint8Array>();
  const files = Object.entries(manifest.files);
  let total = manifestBytes.length;
  for (const [name, pin] of files) {
    require(pin.size_bytes <= MAX_MEMBER && isDigest(pin.sha256), `Invalid file pin: ${name}`);
    total += pin.size_bytes;
    require(total <= MAX_TOTAL, "Pack exceeds size limit");
  }
  const contents = await Promise.all(files.map(async ([name, pin]) => {
    const content = await readMember(read, name, pin.size_bytes);
    require(
      content.length === pin.size_bytes && (await sha256(content)) === pin.sha256,
      `Member size or SHA-256 mismatch: ${name}`,
    );
    return content;
  }));
  files.forEach(([name], i) => bytes.set(name, contents[i]));

  const json = (name: string): unknown => {
    const value = parseJson(bytes.get(name)!, name);
    refuseRevealFields(value, name);
    return value;
  };
  const metaJson = json("pack.json");
  metadataV(metaJson, "pack");
  const metadata = metaJson as Metadata;
  const size = verifyMetadata(metadata);
  const rightsJson = json("rights.json");
  rightsV(rightsJson, "rights");
  const rights = rightsJson as Rights;
  return { manifestSha: manifestSha, metadata, size, rights, bytes, json };
}

export async function openPack(read: ReadFile, pins: readonly string[]): Promise<Pack> {
  const { manifestSha, metadata, size, rights, bytes, json } = await openProjection(read, pins);
  require(metadata.kind !== "replay", "Use the historical replay reader");
  const trackA = metadata.kind === "track_a";
  const named = trackA && metadata.release_version === "1.1.0";
  require(bytes.size === MEMBERS.length + Number(named) && MEMBERS.every((name) => bytes.has(name)) &&
    bytes.has("names.json") === named, "Invalid forecast pack inventory");
  verifyRights(rights, trackA, named);
  const idJson = json("identities.json");
  arr(identityV)(idJson, "identities");
  const identities = idJson as Identity[];
  const forecasts = [json("forecast-12.json"), json("forecast-24.json")] as [Forecast, Forecast];
  const queues = [json("queue-12.json"), json("queue-24.json")] as [Queue, Queue];
  forecasts.forEach((f, i) => forecastV(f, `forecast[${i}]`));
  queues.forEach((q, i) => queueV(q, `queue[${i}]`));

  require(
    identities.length === size && identities.every((r, i) => i === 0 || identities[i - 1].drug_id < r.drug_id),
    "Unexpected or unsorted identity roster",
  );
  identities.forEach((row, i) => verifyIdentity(row, i + 1, metadata.kind));

  const rawRoster = bytes.get("roster.jsonl")!;
  require((await sha256(rawRoster)) === metadata.sources[0].sha256, "Canonical roster SHA-256 mismatch");
  const lines = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })
    .decode(rawRoster)
    .split("\n")
    .map((l) => l.replace(/\r$/, ""));
  if (lines[lines.length - 1] === "") lines.pop();
  let cursor = 0;
  const m3Ranks: Map<string, number>[] = [];
  [12, 24].forEach((h, i) => {
    const forecast = forecasts[i];
    const queue = queues[i];
    require(
      forecast.horizon_months === h &&
        forecast.rows.length === size &&
        queue.horizon_months === h &&
        queue.arm === "m3" &&
        queue.capacity === Math.floor(size / 5),
      "Invalid forecast roster or queue capacity",
    );
    forecast.rows.forEach((row, j) => {
      require(cursor < lines.length, "Incomplete roster");
      const frozenJson = parseJson(new TextEncoder().encode(lines[cursor++]), "roster.jsonl");
      rosterRowV(frozenJson, "roster");
      const frozen = frozenJson as { key: string; horizon_months: number; t0: string };
      require(
        row.drug_id === identities[j].drug_id &&
          frozen.key === row.drug_id &&
          frozen.horizon_months === h &&
          frozen.t0 === metadata.cutoff,
        "Roster order or identity mismatch",
      );
      for (const arm of ["b1", "m1", "m3"] as Arm[]) {
        const claim = row.claims[arm];
        require(
          [claim.native, claim.calibrated, claim.inclusion_probability].every((v) => v >= 0 && v <= 1),
          "Invalid model probability",
        );
        verifyEvidence(claim.evidence, `${arm}/${row.drug_id}/${h}`, arm, `line:${i * size + j + 1}`, "model_output", metadata.kind);
      }
    });
    verifyArm(forecast, "b1", queue.capacity);
    verifyArm(forecast, "m1", queue.capacity);
    const m3 = verifyArm(forecast, "m3", queue.capacity);
    require(JSON.stringify(m3.slots) === JSON.stringify(queue.slots.map((s) => ({ drug_id: s.drug_id, rank: s.rank, inclusion_probability: s.inclusion_probability }))), "Invalid M3 queue slots");
    m3Ranks.push(m3.ranks);
  });
  require(cursor === lines.length, "Extra roster rows");
  const names = named ? verifyNames(json("names.json"), identities, metadata.cutoff) : null;
  const namesByUnii = new Map(names?.rows.map((row) => [row.unii, row]));
  return {
    manifestSha256: manifestSha,
    names,
    namesByUnii,
    metadata: { ...metadata, kind: metadata.kind },
    rights,
    identities,
    forecasts,
    queues,
    m3Ranks: m3Ranks as [Map<string, number>, Map<string, number>],
    index: new Map(identities.map((r, i) => [r.drug_id, i])),
  };
}
const NAME_SOURCE = "fda-unii-names";
const nameCatalogV = obj({
  source: sourceV,
  archive_sha256: str,
  rows: arr(obj({
    unii: str,
    preferred_name: str,
    preferred_line: uint(0xffffffff),
    synonyms: arr(obj({ name: str, line: uint(0xffffffff) })),
  })),
});
const namesEncoder = new TextEncoder();
const validName = (name: string) =>
  name.length > 0 && namesEncoder.encode(name).length <= 2048 &&
  !/^\p{White_Space}|\p{White_Space}$/u.test(name) && !/\p{Cc}/u.test(name);

function compareNames(a: string, b: string): number {
  const left = [...a];
  const right = [...b];
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const difference = left[i].codePointAt(0)! - right[i].codePointAt(0)!;
    if (difference !== 0) return difference;
  }
  return left.length - right.length;
}

/** Match Rust's split_whitespace and Unicode lowercasing. */
export const normalizeSearch = (text: string) => text.split(/\p{White_Space}+/u).filter(Boolean).join(" ").toLowerCase();

function verifyNames(value: unknown, identities: Identity[], cutoff: string): NameCatalog {
  nameCatalogV(value, "names");
  const names = value as NameCatalog;
  const source = names.source;
  verifyDates(source);
  require(names.archive_sha256 === "c63082f452eed6a172bc90a9a09ef54e298373edfca790c82237997b5edf874e" &&
    source.source_id === NAME_SOURCE && source.member === "UNII_Names_4Aug2026.txt" &&
    source.edition === "2026-08-04" && source.issuer === "US FDA / GSRS" &&
    source.canonical_url === "https://precision.fda.gov/uniisearch/archive/latest/UNIIs.zip" &&
    source.published_on === source.edition && source.evidence_through === source.edition && source.edition <= cutoff &&
    source.sha256 === "8269172c761da300aa26f3a0e4718d961771058dc9fe880ee0c92b317e62fb59",
  "Unpinned FDA UNII names edition");
  const expected = [...new Set(identities.flatMap((row) => row.active_moiety_unii))].sort();
  require(names.rows.length === expected.length && names.rows.every((row, i) => row.unii === expected[i]),
    "UNII names do not match the frozen identity components");
  for (const row of names.rows) {
    const preferred = normalizeSearch(row.preferred_name);
    require(validName(row.preferred_name) && row.preferred_line >= 2 &&
      row.synonyms.every((alias, i) => validName(alias.name) && alias.line >= 2 &&
        normalizeSearch(alias.name) !== preferred &&
        (i === 0 || compareNames(row.synonyms[i - 1].name, alias.name) < 0)),
    `Invalid UNII name or source locator for ${row.unii}`);
  }
  return names;
}

export function displayName(pack: Pack, row: Identity): string {
  if (!pack.names) return row.normalized_names.join(" + ") || row.drug_id;
  return row.drug_id.split("|").map((part) => {
    if (!part.startsWith("U:")) return part.replace(/^E:/, "");
    const unii = part.slice(2);
    return pack.namesByUnii.get(unii)?.preferred_name ?? unii;
  }).join(" + ");
}

export function searchIdentities(pack: Pack, query: string): Identity[] {
  const q = normalizeSearch(query);
  if (!q) return [];
  const hits: { row: Identity; grade: number }[] = [];
  for (const row of pack.identities) {
    const names = [row.drug_id, displayName(pack, row), ...row.active_moiety_unii, ...row.normalized_names];
    for (const unii of row.active_moiety_unii) {
      const record = pack.namesByUnii.get(unii);
      if (record) names.push(record.preferred_name, ...record.synonyms.map((alias) => alias.name));
    }
    let grade = 3;
    for (const name of names) {
      const text = normalizeSearch(name);
      if (text === q) {
        grade = 0;
        break;
      }
      if (text.startsWith(q)) grade = Math.min(grade, 1);
      else if (text.includes(q)) grade = Math.min(grade, 2);
    }
    if (grade < 3) hits.push({ row, grade });
  }
  return hits.sort((a, b) => a.grade - b.grade || cmp(a.row.drug_id, b.row.drug_id)).map(({ row }) => row);
}

export async function openReplayPack(read: ReadFile, pins: readonly string[]): Promise<ReplayPack> {
  const { manifestSha, metadata, rights, bytes, json } = await openProjection(read, pins);
  require(metadata.kind === "replay" && bytes.size === REPLAY_MEMBERS.length &&
    REPLAY_MEMBERS.every((name) => bytes.has(name)), "Invalid replay default inventory");
  for (const [name, pin] of Object.entries(REPLAY_MEMBER_PINS)) {
    require(await sha256(bytes.get(name)!) === pin, `Unpinned replay default member: ${name}`);
  }
  require(rights.fields.every((grant) => grant.redistribution && grant.commercial_use), "Replay contains unapproved rights");
  const cases = json("replay.json");
  arr(obj({
    drug_id: str, display_name: str, listed_products: arr(str), listed_us_patent: str,
    products_evidence: evidenceV, patent_evidence: evidenceV,
  }))(cases, "replay");
  return { manifestSha256: manifestSha, metadata, rights, cases: cases as ReplayCase[] };
}

const revealV = obj({
  schema_version: uint(255),
  default_manifest_sha256: str,
  release_id: str,
  drug_id: str,
  horizon_months: uint(255),
  classification: oneOf("miss", "catch", "false_alarm"),
  first_final_anda_date: nullable(str),
  development_rank: uint(65535),
  development_queue_size: uint(65535),
  sources: arr(obj({ source: sourceV, rights: rightsEntryV, evidence: evidenceV })),
});

/** Verify one explicitly requested reveal without modifying the default projection. */
export async function revealReplay(
  pack: ReplayPack, read: ReadFile, pin: string, drugId: string, months: number,
): Promise<ReplayReveal> {
  require(pack.metadata.kind === "replay", "This release has no historical reveal route");
  require(pack.cases.some((row) => row.drug_id === drugId), "Unknown replay identity");
  const horizon = pack.metadata.horizons[0];
  require(months === horizon.months, "Unknown replay horizon");
  const bytes = await readMember(read, `${drugId.slice(2)}.json`, MAX_MANIFEST);
  require(isDigest(pin) && await sha256(bytes) === pin, "Reveal SHA-256 mismatch");
  const value = parseJson(bytes, "historical reveal");
  revealV(value, "historical reveal");
  const reveal = value as ReplayReveal;
  require(reveal.schema_version === 1 && reveal.default_manifest_sha256 === pack.manifestSha256 &&
    reveal.release_id === pack.metadata.release_id && reveal.drug_id === drugId && reveal.horizon_months === months,
  "Reveal belongs to another selection");
  const event = reveal.first_final_anda_date;
  const queued = reveal.development_rank <= reveal.development_queue_size;
  require(queued || event !== null, "Unsupported replay stratum");
  const classification = queued ? (event === null ? "false_alarm" : "catch") : "miss";
  require(reveal.development_rank > 0 && reveal.development_queue_size === 108 &&
    reveal.classification === classification && (event === null || (roundtripDay(event) !== null &&
      event > pack.metadata.cutoff && event <= horizon.ends_on)) &&
    reveal.sources.length === (event === null ? 1 : 2), "Invalid historical result scope");
  const [outcome, letter] = reveal.sources;
  require(outcome.source.source_id === "evp-development" && outcome.source.evidence_through >= horizon.ends_on &&
    outcome.rights.license === "Apache-2.0" && outcome.evidence.claim_id === `evp/${drugId}/${months}`,
  "Invalid development outcome source");
  if (event !== null) {
    require(letter.source.source_id === "fda-approval-letter" && letter.source.evidence_through === event &&
      letter.source.issuer === "US FDA" && letter.rights.license === "US government public domain" &&
      letter.evidence.claim_id === `letter/${drugId}/${months}`, "Invalid historical approval letter");
  }
  for (const { source, rights, evidence } of reveal.sources) {
    verifyDates(source);
    require(source.published_on > pack.metadata.cutoff && isDigest(source.sha256) &&
      source.canonical_url?.startsWith("https://") === true && source.source_id === rights.id &&
      source.source_id === evidence.source_id && rights.redistribution && rights.commercial_use &&
      evidence.locator.split(/\p{White_Space}+/u).some(Boolean) && evidence.role === "observed" &&
      evidence.verification === "hash_matched", "Invalid later evidence or rights");
  }
  return reveal;
}
