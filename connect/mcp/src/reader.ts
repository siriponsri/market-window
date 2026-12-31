import { constants } from "node:fs";
import { lstat, open, readdir, realpath } from "node:fs/promises";
import { join, resolve } from "node:path";
import pins from "../../../app/pins.json" with { type: "json" };
import {
  MEMBERS, displayName, normalizeSearch, openPack, openReplayPack, type Pack, type ReadFile, type ReplayPack,
} from "../../../app/src/lib/packReader.ts";
import {
  buildNamedDossier, buildReplayCase, listReplayCases, searchNamedDrugs,
} from "../../../app/src/lib/commandViews.ts";
import type { ReplayCaseView } from "../../../app/src/lib/contract.ts";
import { summarize } from "../../../app/src/lib/view.ts";
import {
  FTO_NOTICE, M3_LABEL, MAX_RESULT_BYTES, VERSION, tools, type Args, type Failure, type Release,
  type ToolName, type VisibleCitation,
} from "./contract.ts";
import { evidenceNotice, readEvidence, Sidecars } from "./evidence.ts";

const baseMembers = new Set<string>(["manifest.json", "names.json", ...MEMBERS]);
const replayMembers = new Set(["manifest.json", "pack.json", "rights.json", "LICENSE", "replay.json"]);
const samePath = (a: string, b: string) =>
  process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;

/** Tool input cannot affect any path or pin. */
export async function readPinnedMember(directory: string, name: string, maxBytes: number) {
  const path = join(directory, name);
  const info = await lstat(path);
  if (!info.isFile() || info.size > maxBytes || !samePath(await realpath(path), path)) {
    throw new Error("Invalid pack member");
  }
  const flags = constants.O_RDONLY | (process.platform === "win32" ? 0 : constants.O_NOFOLLOW);
  const file = await open(path, flags);
  try {
    const current = await file.stat();
    if (!current.isFile() || current.size > maxBytes) throw new Error("Invalid pack member");
    const buffer = Buffer.alloc(current.size + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await file.read(buffer, offset, buffer.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset !== current.size) throw new Error("Pack member changed while reading");
    return buffer.subarray(0, offset);
  } finally {
    await file.close();
  }
}

async function directoryReader(directory: string, members: ReadonlySet<string>) {
  if (!(await lstat(directory)).isDirectory() || !samePath(await realpath(directory), directory)) {
    throw new Error("Invalid pack directory");
  }
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (!members.has(entry.name) || !entry.isFile()) throw new Error("Unexpected pack member");
  }
  const unread = new Set(entries.map(({ name }) => name));
  const read: ReadFile = async (name, maxBytes) => {
    if (!members.has(name)) throw new Error("Unexpected pack member");
    const bytes = await readPinnedMember(directory, name, maxBytes);
    unread.delete(name);
    return bytes;
  };
  return { read, checkInventory() {
    if (unread.size) throw new Error("Unpinned pack member");
  } };
}

type Base = { kind: "base"; pack: Pack; release: Release };
type Historical = { kind: "replay"; pack: ReplayPack; release: Release };
type Selection = Base | Historical;

function releaseOf({ metadata, manifestSha256 }: Pack | ReplayPack): Release {
  return {
    release_id: metadata.release_id, release_version: metadata.release_version,
    manifest_sha256: manifestSha256, kind: metadata.kind, cutoff: metadata.cutoff,
  };
}

export async function openPublic(stage: string) {
  const root = resolve(stage);
  const currentFiles = await directoryReader(join(root, "pack"), baseMembers);
  const primary = await openPack(currentFiles.read, Object.values(pins.packs));
  currentFiles.checkInventory();
  const historicalFiles = await directoryReader(join(root, "replay", "default"), replayMembers);
  const replay = await openReplayPack(historicalFiles.read, [pins.packs["historical-replay-v1"]]);
  historicalFiles.checkInventory();
  const base: Base = { kind: "base", pack: primary, release: releaseOf(primary) };
  const historical: Historical = { kind: "replay", pack: replay, release: releaseOf(replay) };
  // Every pinned G3 byte is hashed before the connector serves anything.
  const sidecars = new Sidecars(root);
  const edition = { id: primary.metadata.release_id, baseDigest: primary.manifestSha256, asOf: primary.metadata.cutoff };
  await sidecars.warmup(edition, primary.metadata.kind === "track_a" ? undefined : primary.metadata.cutoff);
  return { base, releases: [base, historical], sidecars };
}

function paged<T>(rows: T[], args: { offset?: number; limit?: number }, total = rows.length) {
  const start = args.offset ?? 0;
  const end = start + (args.limit ?? 10);
  return { rows: rows.slice(start, end), total, next_offset: end < rows.length ? end : null };
}

class Refused extends Error {
  code: Failure;
  constructor(code: Failure) {
    super(code);
    this.code = code;
  }
}

function dossier(selection: Selection, drugId: string, months: number) {
  if (selection.kind === "replay") {
    const view: ReplayCaseView | null = buildReplayCase(selection.pack, drugId);
    if (!view) throw new Refused("UNKNOWN_DRUG");
    return { kind: "replay" as const, ...view };
  }
  const view = buildNamedDossier(selection.pack, drugId);
  if (!view) throw new Refused("UNKNOWN_DRUG");
  const selected = view.horizons.find((horizon) => horizon.months === months)!;
  const { inclusion_probability, ...estimate } = selected.m3;
  const hiddenCite = view.horizons.find((horizon) => horizon.months !== months)!.cite;
  return {
    kind: view.release.kind, ...view,
    window: { ...view.window, last_supported: selected.ends_on, horizons: [{ months, ends_on: selected.ends_on }] },
    horizons: [{ ...selected, m3: { ...estimate, selection_weight: inclusion_probability } }],
    citations: view.citations.filter(({ n }) => n !== hiddenCite),
    m3_label: M3_LABEL,
  };
}

function verificationQuestions(citations: VisibleCitation[], replay: boolean) {
  return [
    { id: "verify-product-scope", status: "verification_required",
      question: "Which product presentations and application records define the review scope?",
      citations: citations.filter(({ n }) => n === (replay ? 1 : 2)) },
    { id: "verify-national-rights", status: "verification_required",
      question: "Which national records and claim texts should qualified counsel review for this product and date?",
      citations: replay ? citations.filter(({ n }) => n === 2) : [] },
  ];
}

const replayUnavailable = { state: "not_available", reason: "replay_default" } as const;
const reads = {
  search_drugs(selection, args) {
    if (selection.kind === "replay") {
      const query = normalizeSearch(args.query);
      const rows = listReplayCases(selection.pack).cases.filter(({ display_name, drug_id }) =>
        normalizeSearch(display_name).includes(query) || normalizeSearch(drug_id).includes(query));
      return paged(rows, args);
    }
    const found = searchNamedDrugs(selection.pack, args.query);
    return paged(found.hits, args, found.total);
  },
  get_queue(selection, args) {
    if (selection.kind === "replay") return replayUnavailable;
    const { pack } = selection;
    const queue = pack.queues[args.horizon_months === 12 ? 0 : 1];
    const rows = queue.slots.map(({ drug_id, rank, inclusion_probability }) => ({
      drug_id, rank, display_name: displayName(pack, pack.identities[pack.index.get(drug_id)!]),
      selection_weight: inclusion_probability,
    }));
    return { state: "available", capacity: queue.capacity, m3_label: M3_LABEL, page: paged(rows, args) };
  },
  get_dossier(selection, args) {
    return dossier(selection, args.drug_id, args.horizon_months);
  },
  get_sources(selection, args) {
    const view = dossier(selection, args.drug_id, args.horizon_months);
    const rows = args.citation_number === undefined
      ? view.citations : view.citations.filter(({ n }) => n === args.citation_number);
    if (!rows.length) throw new Refused("UNKNOWN_CITATION");
    return paged(rows, args);
  },
  get_fto_checklist(selection, args) {
    const view = dossier(selection, args.drug_id, args.horizon_months);
    return { drug_id: args.drug_id,
      page: paged(verificationQuestions(view.citations, view.kind === "replay"), args) };
  },
  get_method_card(selection, { horizon_months }) {
    if (selection.kind === "replay") return replayUnavailable;
    const { pack } = selection;
    const summary = summarize(pack);
    return {
      state: "available", endpoint: summary.endpoint, horizon: summary.horizons.find(({ months }) => months === horizon_months)!,
      roster_size: summary.roster_size, capacity: pack.queues[horizon_months === 12 ? 0 : 1].capacity,
      queue_order: "M3 descending; drug ID ascending within ties", comparator_arms: ["B1", "M1"],
      m3_label: M3_LABEL, m3_source: pack.metadata.sources.find(({ source_id }) => source_id === "m3")!,
      evaluation_status: summary.kind === "track_a" ? "prospective_pending" : "synthetic_fixture",
      freeze: pack.metadata.freeze,
    };
  },
  get_evidence(selection, args, sidecars) {
    if (!sidecars) throw new Refused("READ_FAILED");
    return readEvidence(sidecars, {
      release: selection.release, kind: selection.pack.metadata.kind,
      release_version: selection.pack.metadata.release_version,
    }, args);
  },
} satisfies { [N in ToolName]: (selection: Selection, args: Args<N>, sidecars?: Sidecars) => unknown };

export async function readTool<N extends ToolName>(catalog: Awaited<ReturnType<typeof openPublic>>, name: N, input: unknown) {
  const contract = tools[name];
  const parsed = contract.input.safeParse(input);
  const notice = name === "get_evidence" && parsed.success
    ? evidenceNotice((parsed.data as Args<"get_evidence">).module) : undefined;
  let selection: Selection = catalog.base;
  let horizon: 12 | 24 | null = null;
  function wire(data: unknown, error: Failure | null) {
    const structuredContent = contract.output.parse({
      connector_version: VERSION, release: selection.release, horizon_months: horizon, data, error,
      ...(name === "get_fto_checklist" || notice ? { disclaimer: notice ?? FTO_NOTICE } : {}),
    });
    return { structuredContent, content: [{ type: "text" as const, text: JSON.stringify(structuredContent) }],
      ...(error ? { isError: true as const } : {}) };
  }
  if (!parsed.success) return wire(null, "INVALID_ARGUMENTS");
  const args = parsed.data as Args<N>;
  const matched = catalog.releases.find(({ release }) =>
    release.release_id === (args.release_id ?? catalog.base.release.release_id)
    && (args.manifest_sha256 === undefined || release.manifest_sha256 === args.manifest_sha256));
  if (!matched) return wire(null, "RELEASE_MISMATCH");
  selection = matched;
  const months = args.horizon_months;
  if ((months !== 12 && months !== 24) || !selection.pack.metadata.horizons.some((item) => item.months === months)) {
    return wire(null, "UNSUPPORTED_HORIZON");
  }
  horizon = months;
  try {
    const read = reads[name] as (selection: Selection, args: Args<N>, sidecars?: Sidecars) => unknown;
    const result = wire(await read(selection, args, catalog.sidecars), null);
    if (Buffer.byteLength(JSON.stringify(result)) > MAX_RESULT_BYTES) return wire(null, "RESULT_TOO_LARGE");
    return result;
  } catch (error) {
    return wire(null, error instanceof Refused ? error.code : "READ_FAILED");
  }
}
