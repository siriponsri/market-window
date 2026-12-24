import { z } from "zod";
import { EVIDENCE_MODULES } from "../../../app/src/lib/g3/index.ts";

export const VERSION = "0.1.0";
export const FTO_NOTICE = "Decision support only. Qualified counsel determines freedom to operate.";
export const M3_LABEL = "Model estimate (M3)";
export const MAX_REQUEST_BYTES = 16 * 1024;
export const MAX_RESULT_BYTES = 64 * 1024;

const text = z.string();
const digest = text.regex(/^[0-9a-f]{64}$/);
const date = text.regex(/^\d{4}-\d{2}-\d{2}$/);
const count = z.int().nonnegative();
const months = z.union([z.literal(12), z.literal(24)]);
const horizon = z.strictObject({ months, ends_on: date });
const id = text.min(1).max(160);
const forecastKind = z.enum(["track_a", "historical_fixture"]);
const release = z.strictObject({
  release_id: id, release_version: text, manifest_sha256: digest,
  kind: z.enum(["track_a", "historical_fixture", "replay"]), cutoff: date,
});
const source = z.strictObject({
  source_id: id, member: text, edition: text, issuer: text, canonical_url: text.nullable(),
  published_on: date, retrieved_on: date.optional(), evidence_through: date, sha256: digest,
});
const citation = z.strictObject({
  n: z.int().positive(), claim_id: text, locator: text, role: z.enum(["observed", "model_output"]),
  verification: z.enum(["hash_matched", "synthetic"]), source,
  rights: z.strictObject({ id, license: text, terms_url: text, attribution: text }),
});
const budget = z.enum(["inside", "boundary", "outside"]);
const named = z.strictObject({ drug_id: id, display_name: text });
const hit = named.extend({
  matched_alias: text.nullable(), normalized_names: z.array(text), active_moiety_unii: z.array(text),
  rank_24: count, budget_24: budget,
});
const drug = named.extend({
  normalized_names: z.array(text), active_moiety_unii: z.array(text), nda_ids: z.array(text),
  salt: z.null(), route: z.null(), form: z.null(), strength: z.null(),
  aliases: z.array(text), alias_total: count, name_cite: count.nullable(),
});
const page = <T extends z.ZodType>(row: T) => z.strictObject({
  rows: z.array(row).max(25), total: count, next_offset: count.nullable(),
});
const forecast = z.strictObject({
  kind: forecastKind, drug,
  release: release.extend({
    kind: forecastKind, jurisdiction: z.literal("US"), endpoint: text, outcome_status: text,
  }),
  window: z.strictObject({ cutoff: date, last_supported: date, horizons: z.array(horizon).length(1) }),
  horizons: z.array(horizon.extend({
    roster_size: count, capacity: count, rank: count, budget, cite: count,
    m3: z.strictObject({ native: z.number(), calibrated: z.number(), selection_weight: z.number() }),
  })).length(1),
  citations: z.array(citation).max(5),
  m3_label: z.literal(M3_LABEL),
});
const replay = named.extend({
  kind: z.literal("replay"),
  summary: z.strictObject({
    release_id: id, release_version: text, manifest_sha256: digest, as_of: date,
    window_months: z.literal(24), case_count: count,
  }),
  listed_products: z.array(text), listed_us_patent: text, citations: z.array(citation).max(2),
});
const queue = z.strictObject({
  state: z.literal("available"), capacity: count, m3_label: z.literal(M3_LABEL),
  page: page(named.extend({ rank: count, selection_weight: z.number() })),
});
const unavailable = z.strictObject({ state: z.literal("not_available"), reason: z.literal("replay_default") });
const checklist = z.strictObject({
  drug_id: id,
  page: page(z.strictObject({
    id, status: z.literal("verification_required"), question: text, citations: z.array(citation).max(2),
  })),
});
const method = z.strictObject({
  state: z.literal("available"), endpoint: text, horizon, roster_size: count, capacity: count,
  queue_order: z.literal("M3 descending; drug ID ascending within ties"),
  comparator_arms: z.tuple([z.literal("B1"), z.literal("M1")]),
  m3_label: z.literal(M3_LABEL), m3_source: source,
  evaluation_status: z.enum(["prospective_pending", "synthetic_fixture"]),
  freeze: z.strictObject({ tag: text, archive_sha256: digest, freeze_sha256: digest, release_sha256: digest }).nullable(),
});
const evidenceModule = z.enum(EVIDENCE_MODULES);
const evidenceSource = z.strictObject({
  source_id: id, edition: text, sha256: digest, locator: text,
  url: text.optional(), license: text.nullable().optional(), terms_url: text.nullable().optional(),
  synthetic: z.literal(true).optional(),
});
const evidenceRow = z.strictObject({
  id, kind: text, drug_id: id, synthetic: z.boolean(),
  fields: z.record(z.string(), z.unknown()), sources: z.array(evidenceSource).max(10),
});
const evidenceTask = z.strictObject({
  id, label: text, row_id: id.optional(), owner: text.optional(),
});
const evidenceAvailable = z.strictObject({
  module: evidenceModule, drug_id: id, status: z.enum(["partial", "available"]),
  edition: z.strictObject({ id: text, as_of: date, base_digest: digest, sidecar_digest: digest.optional() }),
  page: page(evidenceRow), open_tasks: z.array(evidenceTask).max(64),
});
const evidenceUnavailable = z.strictObject({
  module: evidenceModule, drug_id: id, state: z.literal("not_available"), reason: text, message: text,
});
const evidence = z.union([evidenceAvailable, evidenceUnavailable]);
export type EvidenceModule = z.infer<typeof evidenceModule>;
const failure = z.enum(["INVALID_ARGUMENTS", "RELEASE_MISMATCH", "UNSUPPORTED_HORIZON",
  "UNKNOWN_DRUG", "UNKNOWN_CITATION", "RESULT_TOO_LARGE", "READ_FAILED"]);
export type Failure = z.infer<typeof failure>;

const selection = {
  release_id: id.optional().describe("Leave out to read the current public release. Every reply names the release it read."),
  manifest_sha256: digest.optional().describe("Leave out unless you must pin exact bytes. A different digest is refused."),
  horizon_months: z.int().describe("Forecast horizon in months: 12 or 24."),
};
const pages = { offset: count.max(1000).optional(), limit: z.int().min(1).max(25).optional() };
const dossierSelection = { ...selection, drug_id: id };
const annotations = { readOnlyHint: true, openWorldHint: false, destructiveHint: false, idempotentHint: true };

function tool<I extends z.ZodType, O extends z.ZodType>(description: string, input: I, value: O, notice?: typeof FTO_NOTICE) {
  const output = z.strictObject({
    connector_version: z.literal(VERSION), release, horizon_months: months.nullable(),
    data: value.nullable(), error: failure.nullable(),
    ...(notice ? { disclaimer: z.literal(notice) } : {}),
  });
  return { description, input, output, annotations, inputSchema: z.toJSONSchema(input), outputSchema: z.toJSONSchema(output) };
}

function evidenceTool() {
  const input = z.strictObject({
    ...selection, drug_id: id, module: evidenceModule, ...pages,
  });
  const output = z.strictObject({
    connector_version: z.literal(VERSION), release, horizon_months: months.nullable(),
    data: evidence.nullable(), error: failure.nullable(),
    disclaimer: z.literal(FTO_NOTICE).optional(),
  });
  return {
    description: "Read the prepared evidence rows, sources and open tasks the app shows for one drug and module "
      + "(market, competitor, scientific, regulatory, patent, fto). Patent and fto responses carry the FTO notice.",
    input, output, annotations,
    inputSchema: z.toJSONSchema(input), outputSchema: z.toJSONSchema(output),
  };
}

export const tools = {
  search_drugs: tool("Search public drug names and IDs. Forecast-pack search follows the app's 24-month search order.",
    z.strictObject({ ...selection, ...pages, query: text.trim().min(1).max(128) }), page(z.union([hit, named]))),
  get_queue: tool("Read the published M3 review queue for the selected horizon.",
    z.strictObject({ ...selection, ...pages }), z.union([queue, unavailable])),
  get_dossier: tool("Read the selected dossier and its visible, numbered citations.",
    z.strictObject(dossierSelection), z.discriminatedUnion("kind", [forecast, replay])),
  get_sources: tool("Read visible citations, optionally selecting the exact citation number.",
    z.strictObject({ ...dossierSelection, ...pages, citation_number: z.int().min(1).max(255).optional() }), page(citation)),
  get_fto_checklist: tool("Read public verification questions. " + FTO_NOTICE,
    z.strictObject({ ...dossierSelection, ...pages }), checklist, FTO_NOTICE),
  get_method_card: tool("Read the frozen method, scope and evaluation status for this selection.",
    z.strictObject(selection), z.union([method, unavailable])),
  get_evidence: evidenceTool(),
};

export type ToolName = keyof typeof tools;
export type Args<N extends ToolName> = z.infer<(typeof tools)[N]["input"]>;
export type Release = z.infer<typeof release>;
export type VisibleCitation = z.infer<typeof citation>;
