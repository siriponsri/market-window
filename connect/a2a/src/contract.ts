import { z } from "zod";

export const VERSION = "0.1.0";
export const FTO_NOTICE = "Decision support only. Qualified counsel determines freedom to operate.";
export const scopeForSkill = {
  "launch-scenario-assistant": "mw:public-launch:prepare",
  "fto-prep": "mw:public-fto:prepare",
} as const;
export const scopes = {
  start: "mw:tasks:start", read: "mw:tasks:read", cancel: "mw:tasks:cancel",
} as const;

const text = (maximum: number) => z.string().min(1).max(maximum);
const uuid = z.uuidv4();
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const skill = z.enum(["launch-scenario-assistant", "fto-prep"]);
const selection = z.strictObject({
  release_id: text(160), release_version: text(32), manifest_sha256: digest,
  drug_id: text(160), cutoff: date, horizon_months: z.union([z.literal(12), z.literal(24)]),
});
const anchor = z.strictObject({
  claim_id: text(256), source_id: text(160), edition: text(160),
  sha256: digest, locator: text(4096), published_on: date, evidence_through: date,
});
const claims = z.array(anchor).min(1).max(20);
export const publicCase = z.strictObject({ selection, claims });
export const startInput = z.strictObject({
  version: z.literal(VERSION), request_id: uuid, skill, selection,
});
export const taskInput = z.strictObject({ version: z.literal(VERSION), task_id: uuid });
export const workingStage = z.enum(["projecting", "assembling"]);
const stage = z.union([z.literal("queued"), workingStage]);
export const progressInput = taskInput.extend({ stage: workingStage });
const artifactBase = z.strictObject({
  version: z.literal(VERSION), artifact_id: uuid, task_id: uuid, selection, claims,
  kind: z.literal("public_evidence_reference"), review_status: z.literal("draft"),
});
export const artifact = z.discriminatedUnion("skill", [
  artifactBase.extend({ skill: z.literal("fto-prep"), disclaimer: z.literal(FTO_NOTICE) }),
  artifactBase.extend({ skill: z.literal("launch-scenario-assistant"), disclaimer: z.null() }),
]);
const taskBase = z.strictObject({
  version: z.literal(VERSION), task_id: uuid, skill, selection, revision: z.int().nonnegative(),
  created_at: z.iso.datetime(), updated_at: z.iso.datetime(), expires_at: z.iso.datetime(),
});
export const task = z.discriminatedUnion("state", [
  taskBase.extend({ state: z.literal("submitted"), stage: z.literal("queued"), artifact: z.null() }),
  taskBase.extend({ state: z.literal("working"), stage: workingStage, artifact: z.null() }),
  taskBase.extend({ state: z.literal("completed"), stage: z.literal("assembling"), artifact }),
  taskBase.extend({ state: z.literal("canceled"), stage, artifact: z.null() }),
  taskBase.extend({ state: z.literal("expired"), stage, artifact: z.null() }),
]);
export const agentCard = z.strictObject({
  name: text(160), description: text(1024), version: z.literal(VERSION),
  supportedInterfaces: z.array(z.strictObject({
    url: z.literal("https://market-window.invalid/a2a"),
    protocolBinding: z.literal("JSONRPC"), protocolVersion: z.literal("1.0"),
  })).length(1),
  capabilities: z.strictObject({ streaming: z.literal(false), pushNotifications: z.literal(false) }),
  defaultInputModes: z.tuple([z.literal("application/json")]),
  defaultOutputModes: z.tuple([z.literal("application/json")]),
  skills: z.array(z.strictObject({
    id: skill, name: text(160), description: text(1024), tags: z.array(text(160)).min(1),
  })).length(2),
});

export type Selection = z.infer<typeof selection>;
export type PublicCase = z.infer<typeof publicCase>;
export type Task = z.infer<typeof task>;
export type Stage = z.infer<typeof workingStage>;
export type Scope = (typeof scopes)[keyof typeof scopes] | (typeof scopeForSkill)[keyof typeof scopeForSkill];
export type Principal = { id: string; scopes: ReadonlySet<Scope> };

export function schemaDocument() {
  const scope = z.enum([...Object.values(scopes), ...Object.values(scopeForSkill)]);
  const schemas = { agentCard, startInput, taskInput, progressInput, task, artifact, publicCase, scope };
  const definitions = Object.fromEntries(Object.entries(schemas).map(([name, schema]) => {
    const { $schema: ignored, ...definition } = z.toJSONSchema(schema);
    return [name, definition];
  }));
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: "Market Window local A2A draft v" + VERSION, $defs: definitions,
  };
}
