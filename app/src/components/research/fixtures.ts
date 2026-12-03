// Fictional UI examples, loaded only while the backend research reader is not wired. The bytes come
// from the frozen examples under data-pack/research/fixtures so there is one copy to keep current.
// Every value is fictional and the screen says so in a visible notice.
import { RESEARCH_VERSION, type Pane, type ResearchQuery } from "../../lib/research/index.ts";

export type FixtureKind = "current" | "stale";

export type FixtureFile = { fixture: "FIXTURE"; query: ResearchQuery; pane: Pane };

export async function loadFixture(kind: FixtureKind): Promise<FixtureFile> {
  const module = kind === "stale"
    ? await import("../../../../data-pack/research/fixtures/FIXTURE-stale-pane.json")
    : await import("../../../../data-pack/research/fixtures/FIXTURE-pane.json");
  return module.default as unknown as FixtureFile;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Shape check before any fixture value reaches the screen. Null means the file is not the wire type. */
export function checkedPane(value: unknown): Pane | null {
  if (!isObject(value) || value.version !== RESEARCH_VERSION) return null;
  if (!Array.isArray(value.fields) || !Array.isArray(value.scopes) || !Array.isArray(value.traces)) return null;
  if (!["available", "partial", "unavailable", "incompatible"].includes(value.state as Pane["state"])) return null;
  if (!["general", "current", "STALE"].includes(value.bindingState as Pane["bindingState"])) return null;
  return value as unknown as Pane;
}
