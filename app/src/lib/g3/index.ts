/** Market Window G3 interface and stable route slugs, version 1.0.0. */
import type { WorkflowAction, WorkflowQuery, WorkflowView } from "../workflow/integration.ts";
export const G3_VERSION = "mw-g3/1.0.0" as const;
export const DOSSIER_MODULES = [
  "market", "scout", "competitor", "scientific", "regulatory", "patent", "fto", "studio",
] as const;
export const G3_VIEW_PROPS_VERSION = "mw-g3/view-props/1.1.0";
/** Proposed global entry for the existing no-drug Patent projection. */
export const PATENT_REPLAY_ROUTE = "#/patent";
export const PORTFOLIO_ROUTE = "#/portfolio";
export const FTO_DISCLAIMER = "Decision support only. Qualified counsel determines freedom to operate.";
export type DossierModule = typeof DOSSIER_MODULES[number];
/** Modules that only show prepared evidence, so they are blank for a drug without any. */
export const EVIDENCE_MODULES = ["market", "competitor", "scientific", "regulatory", "patent", "fto"] as const;
export type EvidenceModule = typeof EVIDENCE_MODULES[number];
export type ModuleId = DossierModule | "portfolio";
/** Prepared list of pages with data for each drug, next to the app. Written by scripts/index-pages.mjs. */
export const PAGE_INDEX = "g3-pages.json";

export interface ModuleQuery {
  drugId?: string;
  module: ModuleId;
  territory: string;
  release: string;
  cutoff: string;
  /** Optional current sidecar evidence date. The forecast cutoff still selects the G2 release. */
  evidenceCutoff?: string;
  horizon: 12 | 24;
  /** Explicitly selected workflow case. A dossier drug ID must match the selected case. */
  workflow?: WorkflowQuery;
}

/** Verified scope exposed to the module view for its local actions. */
export interface ModuleViewScope {
  territory: string;
  evidenceCutoff?: string;
  release?: string;
}

export interface Edition {
  id: string;
  baseDigest: string;
  asOf: string;
  sidecarDigest?: string;
}

export interface SourceRef {
  sourceId: string;
  edition: string;
  sha256: string;
  locator: string;
  url?: string;
  synthetic?: boolean;
}

export interface OpenTask {
  id: string;
  label: string;
  rowId?: string;
  owner?: string;
}

export interface ProjectedRow extends Record<string, unknown> {
  id: string;
}

export interface ModuleView<Row extends ProjectedRow = ProjectedRow> {
  version: typeof G3_VERSION;
  module: ModuleId;
  status: "available" | "partial" | "unavailable" | "incompatible";
  rows: Row[];
  units: Record<string, string>;
  sources: SourceRef[];
  openTasks: OpenTask[];
  edition: Edition;
  disclaimer?: string;
  workflow?: Partial<WorkflowView> | null;
}

export interface FieldError {
  code: string;
  field: string;
  rowId: string;
  message: string;
}

export type LocalActionName = "import" | "confirm" | "calculate" | "copy" | "assign" | "verify" |
  "lock" | "flag" | "unflag" | "signoff" | "exportReferral" | "remove" | WorkflowAction["action"];
export interface LocalAction<Payload = unknown> {
  action: LocalActionName;
  module: ModuleId;
  payload: Payload;
}
export type ActionResult<Data = unknown> =
  | { ok: true; data: Data }
  | { ok: false; errors: FieldError[] };

export interface G3Api {
  readModule(query: ModuleQuery): Promise<ModuleView>;
  /** Prepared evidence modules that hold no row for this drug. A module that fails to open is not listed. */
  emptyModules(drugId: string): Promise<EvidenceModule[]>;
  runLocalAction(action: LocalAction): Promise<ActionResult>;
}

/** Only a verified, pinned sidecar may populate this context. */
export interface LaneContext {
  edition: Edition;
  members: Readonly<Record<string, unknown>>;
  memberDigests?: Readonly<Record<string, string>>;
}

export interface LaneAdapter {
  readModule(query: ModuleQuery, context: LaneContext, storage?: LocalRecords): ModuleView | Promise<ModuleView>;
  runLocalAction?(action: LocalAction, context: LaneContext, storage: LocalRecords):
    ActionResult | Promise<ActionResult>;
}

export interface LocalRecords {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
  remove(key: string): void;
}

export type { LaneAAction, PortfolioImportPayload, PortfolioConfirmPayload, ScoutPreferencePayload,
  StudioCalculatePayload, StudioCopyPayload } from "./a/index.ts";
