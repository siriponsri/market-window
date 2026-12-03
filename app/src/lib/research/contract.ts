import type { Binding as WorkflowBinding } from "../workflow/spec.ts";
export type { SpecHeader as WorkflowSpecHeader } from "../workflow/spec.ts";
export type Binding = { -readonly [Key in keyof WorkflowBinding]: WorkflowBinding[Key] };

export const RESEARCH_VERSION = "mw-research/1.0.0" as const;

export type ResearchQuery = { baseDigest: string; asOf: string; binding: Binding | null };
export type Label = "observed" | "forecast" | "scenario" | "human-pending" | "UNVERIFIED";
export type Status = "BLOCKED" | "NOT_RUN" | "EXCLUDED" | null;

export type Field = {
  id: string;
  value: string | number | boolean | null;
  label: Label;
  status: Status;
  originalState: string | null;
  reason: string | null;
  unit: string | null;
  scopeId: string;
  traceId: string;
  owner: string | null;
};

export type SpecHeader = {
  binding: Binding;
  presentation: string | null;
  jurisdiction: string | null;
  channel: string | null;
  cutoff: string;
  missingOwners: Record<string, string | null>;
};

export type Scope = {
  id: string;
  kind: "general" | "case";
  endpoint: string;
  geography: string | null;
  presentation: string | null;
  exposure: string;
  eventPeriod: string | null;
  availableOn: string;
  cutoff: string | null;
  retrievedOn: string | null;
  limitation: string;
};

export type Rights = {
  license: string;
  termsUrl: string | null;
  attribution: string;
  transformation: string;
  redistribution: boolean;
  commercialUse: boolean;
};

export type EvidenceRef = {
  id: string;
  issuer: string;
  edition: string;
  sha256: string;
  locator: string;
  summary: string;
  rights: Rights;
};

export type Trace = {
  id: string;
  source: EvidenceRef | null;
  receipt: EvidenceRef | null;
  snapshot: string | null;
  reason: string | null;
};

export type Pane = {
  version: typeof RESEARCH_VERSION;
  edition: string | null;
  state: "available" | "partial" | "unavailable" | "incompatible";
  header: SpecHeader | null;
  bindingState: "general" | "current" | "STALE";
  fields: Field[];
  scopes: Scope[];
  traces: Trace[];
};

export interface ResearchApi { read(query: ResearchQuery): Promise<Pane> }
