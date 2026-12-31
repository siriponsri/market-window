import { displayName, PackError, sha256, type Pack, type ReadFile } from "../../packReader.ts";
import { G3_VERSION, type Edition, type LaneContext, type ModuleQuery, type ModuleView, type ModuleViewScope } from "../index.ts";
import { isDate, object } from "./calculate.ts";
import type { LaneABase, RankRow } from "./index.ts";

export const MAX_G3_MANIFEST = 32 * 1024;
export const MAX_G3_MEMBER = 8 * 1024 * 1024;
export type Lane = "a" | "b" | "c";
export const laneOf = (module: string): Lane | null => {
  if (["portfolio", "scout", "studio"].includes(module)) return "a";
  if (["market", "competitor", "regulatory"].includes(module)) return "b";
  if (["fto", "patent", "scientific"].includes(module)) return "c";
  return null;
};

export function baseEdition(pack: Pack): Edition {
  return { id: pack.metadata.release_id, baseDigest: pack.manifestSha256, asOf: pack.metadata.cutoff };
}

/** Current Track A uses the sidecar evidence date. Lane B's gated fictional dossier exercises current data. */
export const currentEvidence = (kind: string, query: ModuleQuery) =>
  kind === "track_a" || (kind === "historical_fixture" && laneOf(query.module) === "b"
    && /^FICTIONAL SAMPLE [1-5]$/.test(query.drugId ?? ""));

export const effectiveCutoff = (current: boolean, query: ModuleQuery, edition: Edition) => {
  const requested = current ? (query.evidenceCutoff ?? edition.asOf) : query.cutoff;
  return requested < edition.asOf ? requested : edition.asOf;
};

/** The dossier host can request the territories represented by each lane B view. */
export const defaultModuleTerritory = (module: ModuleQuery["module"]) => laneOf(module) === "b" ? "ALL" : "TH";

/** Use the resolved request alongside its loaded view to build referral or replay props. */
export function moduleViewScope(kind: string, query: ModuleQuery, view?: ModuleView): ModuleViewScope {
  const territory = query.territory;
  if (!view || view.module !== query.module || (view.status !== "available" && view.status !== "partial")) {
    return { territory };
  }
  const evidenceCutoff = laneOf(query.module) === "a" ? query.cutoff :
    effectiveCutoff(currentEvidence(kind, query), query, view.edition);
  return { territory, evidenceCutoff, release: view.edition.id };
}

export function checkScope(edition: Edition, releaseVersion: string, query: ModuleQuery, current: boolean) {
  if (!laneOf(query.module) || ![edition.id, edition.baseDigest, releaseVersion].includes(query.release) ||
      query.cutoff !== edition.asOf ||
      (query.evidenceCutoff !== undefined && (!current || !isDate(query.evidenceCutoff))) || ![12, 24].includes(query.horizon) ||
      typeof query.territory !== "string" || (!/^[A-Z]{2}$/.test(query.territory) && !(query.territory === "ALL" && laneOf(query.module) === "b")) ||
      (query.drugId !== undefined && (typeof query.drugId !== "string" || !query.drugId))) {
    throw new PackError("G3 query is outside the installed release scope");
  }
}

export function frozenBase(pack: Pack, query: ModuleQuery): LaneABase {
  const edition = baseEdition(pack);
  checkScope(edition, pack.metadata.release_version, query, currentEvidence(pack.metadata.kind, query));
  const i = query.horizon === 12 ? 0 : 1;
  const roster = pack.forecasts[i].rows;
  const queue = pack.queues[i];
  const sourceMap = new Map(pack.metadata.sources.map((source) => [source.source_id, source]));
  const queued = new Set(queue.slots.map(({ drug_id }) => drug_id));
  const names = new Map(pack.identities.map((row) => [row.drug_id, displayName(pack, row)]));
  const candidates = pack.identities.map((row) => ({
    id: row.drug_id,
    names: [names.get(row.drug_id)!, ...row.normalized_names, ...row.active_moiety_unii],
    brands: row.active_moiety_unii.flatMap((unii) => pack.namesByUnii.get(unii)?.synonyms.map(({ name }) => name) ?? []),
    presentations: [],
  }));
  const sorted = [...roster].sort((a, b) => {
    const rank = pack.m3Ranks[i].get(a.drug_id)! - pack.m3Ranks[i].get(b.drug_id)!;
    return rank || (a.drug_id < b.drug_id ? -1 : 1);
  });
  const ties = new Map<number, number>();
  for (const row of sorted) {
    const rank = pack.m3Ranks[i].get(row.drug_id)!;
    ties.set(rank, (ties.get(rank) ?? 0) + 1);
  }
  const ranks = sorted.map((row, at): RankRow => {
    const claim = row.claims.m3;
    const source = sourceMap.get(claim.evidence.source_id)!;
    const nativeRank = pack.m3Ranks[i].get(row.drug_id)!;
    const tieSize = ties.get(nativeRank)!;
    const below = roster.length - (nativeRank - 1) - tieSize;
    return {
      id: row.drug_id, displayName: names.get(row.drug_id)!, nativeRank, tieSize, nativeOrder: at + 1,
      native: claim.native, calibrated: claim.calibrated, inclusionProbability: claim.inclusion_probability,
      midrank: roster.length === 1 ? null : { numerator: 2 * below + tieSize - 1, denominator: 2 * (roster.length - 1) },
      inReleasedQueue: queued.has(row.drug_id), source: {
        sourceId: source.source_id, edition: source.edition, sha256: source.sha256, locator: claim.evidence.locator,
        ...(source.canonical_url ? { url: source.canonical_url } : {}),
        ...(claim.evidence.verification === "synthetic" ? { synthetic: true } : {}),
      },
    };
  });
  return { edition, candidates, ranks, capacity: queue.capacity };
}

export class MissingSidecar extends Error {}

export async function openSidecar(
  read: ReadFile, pin: string, lane: Lane, edition: Edition, cutoff?: string,
): Promise<LaneContext | null> {
  const readJson = async (file: string, max: number, hash: unknown, size?: unknown) => {
    const bytes = await read(file, max);
    if (bytes.length > max || (size !== undefined && size !== bytes.length) || hash !== await sha256(bytes)) {
      throw new PackError("G3 digest or size mismatch");
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
  };
  let root;
  try {
    root = object(await readJson("manifest.json", MAX_G3_MANIFEST, pin));
  } catch (error) {
    if (error instanceof MissingSidecar) return null;
    throw error;
  }
  if (root.version !== G3_VERSION) throw new PackError("Unsupported G3 registrar version");
  const entry = object(object(root.lanes)[lane]);
  if (!Object.keys(entry).length) return null;
  const descriptor = object(await readJson(lane + "/manifest.json", MAX_G3_MANIFEST, entry.sha256, entry.size_bytes));
  const rights = object(descriptor.rights);
  if (descriptor.version !== G3_VERSION || descriptor.lane !== lane ||
      typeof descriptor.edition !== "string" || !descriptor.edition || !isDate(descriptor.asOf) ||
      !Array.isArray(descriptor.compatibleBaseDigests) || !descriptor.compatibleBaseDigests.includes(edition.baseDigest) ||
      rights.redistribution !== true || rights.commercialUse !== true ||
      typeof rights.license !== "string" || !rights.license ||
      typeof rights.attribution !== "string" || !rights.attribution) {
    throw new PackError("Incompatible or unadmitted G3 sidecar");
  }
  // asOf records assembly time. Readers enforce row-level eligibility.
  if (descriptor.evidenceThrough !== undefined) {
    if (!isDate(descriptor.evidenceThrough)) throw new PackError("Invalid G3 evidence cutoff");
    if (descriptor.evidenceThrough > (cutoff ?? descriptor.asOf)) return null;
  }
  const entries = Object.entries(object(descriptor.members));
  if (!entries.length || entries.length > 64) throw new PackError("Invalid G3 member inventory");
  let total = 0;
  const members: Record<string, unknown> = {};
  const memberDigests: Record<string, string> = {};
  await Promise.all(entries.map(([file, raw]) => {
    const member = object(raw);
    const size = member.size_bytes;
    if (!/^[a-z0-9][a-z0-9-]*\.json$/.test(file) || file === "manifest.json" ||
        typeof size !== "number" || !Number.isInteger(size) || size < 1 || size > MAX_G3_MEMBER || (total += size) > 32 * 1024 * 1024) {
      throw new PackError("Invalid G3 member entry");
    }
    memberDigests[file] = member.sha256 as string;
    members[file] = null;
    return async () => (members[file] = await readJson(lane + "/" + file, size, member.sha256, size));
  }).map((load) => load()));
  return { edition: { id: descriptor.edition, asOf: descriptor.asOf, baseDigest: edition.baseDigest,
    sidecarDigest: entry.sha256 as string }, members, memberDigests };
}
