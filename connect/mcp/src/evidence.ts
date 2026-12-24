/** Prepared G3 evidence for get_evidence. The rows come from the app's own lane adapters. */
import { join, resolve } from "node:path";
import pins from "../../../app/pins.json" with { type: "json" };
import { adapter as laneB } from "../../../app/src/lib/g3/b/index.ts";
import { adapter as laneC } from "../../../app/src/lib/g3/c/index.ts";
import {
  checkScope, currentEvidence, defaultModuleTerritory, effectiveCutoff, laneOf, MissingSidecar, openSidecar,
} from "../../../app/src/lib/g3/a/registry.ts";
import type { Edition, LaneContext, ModuleQuery, ModuleView } from "../../../app/src/lib/g3/index.ts";
import type { ReadFile } from "../../../app/src/lib/packReader.ts";
import { FTO_NOTICE, VERSION, type Args, type EvidenceModule, type Release } from "./contract.ts";
import { readPinnedMember } from "./reader.ts";
const adapters = { b: laneB, c: laneC } as const;
const g3Member = /^(?:manifest\.json|[abc]\/(?:manifest\.json|[a-z0-9][a-z0-9-]*\.json))$/;

type LaneB = typeof laneB;
type LaneC = typeof laneC;
const adapterFor = (module: EvidenceModule): LaneB | LaneC => adapters[laneOf(module) as "b" | "c"];

const g3Reader = (directory: string): ReadFile => async (name, maxBytes) => {
  if (!g3Member.test(name)) throw new Error("Unexpected G3 member");
  try {
    return await readPinnedMember(directory, name, maxBytes);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new MissingSidecar();
    throw error;
  }
};

/** One verified read per lane, base digest and evidence date, like the app's own cache. */
export class Sidecars {
  private cache = new Map<string, LaneContext | null>();

  private stage: string;

  constructor(stage: string) {
    this.stage = stage;
  }

  private async open(lane: "a" | "b" | "c", edition: Edition, cutoff: string | undefined) {
    const read = g3Reader(join(resolve(this.stage), "g3", pins.g3));
    try {
      return await openSidecar(read, pins.g3, lane, edition, cutoff);
    } catch (error) {
      if (error instanceof MissingSidecar) return null;
      throw error;
    }
  }

  async context(lane: "a" | "b" | "c", edition: Edition, cutoff: string | undefined): Promise<LaneContext | null> {
    const key = [lane, edition.baseDigest, cutoff ?? ""].join("|");
    if (!this.cache.has(key)) this.cache.set(key, await this.open(lane, edition, cutoff));
    return this.cache.get(key)!;
  }

  /** Every pinned G3 byte is hashed at startup, so a changed member stops the start. */
  async warmup(edition: Edition, cutoff: string | undefined) {
    for (const lane of ["a", "b", "c"] as const) await this.context(lane, edition, cutoff);
  }
}

/** The app's sidecar cache keys the evidence date the same way before the lane opens. */
const cutoffFor = (kind: string, query: ModuleQuery, edition: Edition) =>
  currentEvidence(kind, query) ? undefined : query.cutoff;

function editionOf(release: Release): Edition {
  return { id: release.release_id, baseDigest: release.manifest_sha256, asOf: release.cutoff };
}

const fields = ({ id: _id, kind: _kind, drugId: _drugId, sourceIds: _sourceIds,
  sourceRefs: _sourceRefs, synthetic: _synthetic, ...rest }: Record<string, unknown>) => rest;

function sourcesOf(row: Record<string, unknown>, view: ModuleView) {
  const refs = Array.isArray(row.sourceRefs) ? row.sourceRefs
    : Array.isArray(row.sourceIds)
      ? view.sources.filter((source) => (row.sourceIds as string[]).includes(source.sourceId))
      : [];
  return refs.map((source) => ({
    source_id: source.sourceId, edition: source.edition, sha256: source.sha256, locator: source.locator,
    ...(source.url ? { url: source.url } : {}),
    ...(source.license !== undefined ? { license: source.license } : {}),
    ...(source.termsUrl !== undefined ? { terms_url: source.termsUrl } : {}),
    ...(source.synthetic ? { synthetic: true as const } : {}),
  }));
}

const notAvailable = (module: EvidenceModule, drugId: string, reason: string) => ({
  module, drug_id: drugId, state: "not_available" as const, reason,
  message: "No prepared evidence rows exist for this selection. A missing record proves nothing.",
});

export async function readEvidence(
  sidecars: Sidecars, selection: { release: Release; kind: string; release_version: string },
  args: Args<"get_evidence">,
) {
  const module = args.module;
  const drugId = args.drug_id;
  const lane = laneOf(module)!;
  const edition = editionOf(selection.release);
  const query: ModuleQuery = {
    module, drugId, territory: defaultModuleTerritory(module),
    release: edition.id, cutoff: edition.asOf, horizon: args.horizon_months as 12 | 24,
  };
  const current = currentEvidence(selection.kind, query);
  checkScope(edition, selection.release_version, query, current);
  const context = await sidecars.context(lane as "b" | "c", edition, cutoffFor(selection.kind, query, edition));
  if (!context) return notAvailable(module, drugId, "sidecar_missing");
  const cutoff = effectiveCutoff(current, query, context.edition);
  const view = await adapterFor(module).readModule({ ...query, cutoff }, context);
  if (view.status === "unavailable" || view.status === "incompatible") {
    return notAvailable(module, drugId, "no_rows");
  }
  const start = args.offset ?? 0;
  const end = start + (args.limit ?? 10);
  const rows = view.rows as Array<Record<string, unknown>>;
  const pageRows = rows.slice(start, end);
  const pageIds = new Set(pageRows.map((row) => String(row.id)));
  return {
    module, drug_id: drugId, status: view.status,
    edition: {
      id: view.edition.id, as_of: view.edition.asOf, base_digest: view.edition.baseDigest,
      ...(view.edition.sidecarDigest ? { sidecar_digest: view.edition.sidecarDigest } : {}),
    },
    page: {
      rows: pageRows.map((row) => ({
        id: String(row.id), kind: String(row.kind), drug_id: String(row.drugId ?? drugId),
        synthetic: row.synthetic === true, fields: fields(row), sources: sourcesOf(row, view),
      })),
      total: rows.length, next_offset: end < rows.length ? end : null,
    },
    open_tasks: (view.openTasks as Array<{ id: string; label: string; rowId?: string; owner?: string }>)
      .filter((task) => task.rowId === undefined || pageIds.has(task.rowId))
      .map((task) => ({
        id: task.id, label: task.label,
        ...(task.rowId !== undefined ? { row_id: task.rowId } : {}),
        ...(task.owner ? { owner: task.owner } : {}),
      })),
  };
}

/** Start-time notice: the fto and patent modules always carry the FTO notice. */
export const evidenceNotice = (module: EvidenceModule | undefined) =>
  module === "fto" || module === "patent" ? FTO_NOTICE : undefined;
