// Patent passage projection and pasted-text segmentation.
// The projection mirrors `project_passages` in the reference claim-passage-locator
// (passages.py): canonical order abstract, claims (1-based), description paragraphs
// (1-based); empty or whitespace-only texts are skipped; identical text at separate
// locators keeps separate slots. Locators keep the printed paragraph marker such as
// [0012] and the claim number, as the task card requires.

export type PassageKind = "abstract" | "claim" | "paragraph";

export interface PatentDocument {
  abstract?: string | null;
  claims?: readonly string[] | null;
  description?: readonly string[] | null;
}

export interface PatentPassage {
  /** Stable internal key, e.g. "paragraph:3"; not shown to the user. */
  key: string;
  /** Display locator: "Abstract", "Claim 2" or "[0012]". */
  locator: string;
  kind: PassageKind;
  /** 1-based index inside its section, or null for the abstract. */
  number: number | null;
  text: string;
  /** Position in canonical projection order; used for deterministic ties. */
  order: number;
}

/** Paragraph marker at the start of a description paragraph, e.g. "[0012]". */
const PARAGRAPH_MARKER = /^\s*\[(\d{1,6})\]/;
const CLAIM_START = /^\s*(\d{1,3})\s*[.)]\s+\S/;

const HEADING =
  /^(?:abstract|claims?|what is claimed is|we claim|i claim|the invention claimed is|description|detailed description(?: of the (?:invention|embodiments|drawings))?|summary(?: of the invention)?|technical field|background(?: of the invention)?|brief description of the (?:drawings|invention)|field of the invention)\s*:?\s*$/i;

type Section = "unknown" | "abstract" | "claims" | "description";

function headingSection(line: string): Section | null {
  if (!HEADING.test(line)) return null;
  const lower = line.toLowerCase();
  if (lower.startsWith("abstract")) return "abstract";
  if (
    lower.startsWith("claim") ||
    lower.startsWith("what is claimed") ||
    lower.startsWith("we claim") ||
    lower.startsWith("i claim") ||
    lower.startsWith("the invention claimed")
  ) {
    return "claims";
  }
  return "description";
}

/** Printed paragraph locator, keeping [0012] when present, else a 4-digit index. */
export function paragraphLocator(text: string, index: number): string {
  const match = PARAGRAPH_MARKER.exec(text);
  if (match) return `[${match[1]}]`;
  return `[${String(index).padStart(4, "0")}]`;
}

export function claimLocator(index: number): string {
  return `Claim ${index}`;
}

export const ABSTRACT_LOCATOR = "Abstract";

/** Mirror of passages.py `project_passages`, returned as an ordered list. */
export function projectPassages(document: PatentDocument): PatentPassage[] {
  const passages: PatentPassage[] = [];
  const add = (kind: PassageKind, number: number | null, text: string | null | undefined) => {
    if (!text || !text.trim()) return;
    const key = kind === "abstract" ? "abstract" : `${kind}:${number}`;
    const locator =
      kind === "abstract"
        ? ABSTRACT_LOCATOR
        : kind === "claim"
          ? claimLocator(number as number)
          : paragraphLocator(text, number as number);
    passages.push({ key, locator, kind, number, text, order: passages.length });
  };
  add("abstract", null, document.abstract);
  (document.claims ?? []).forEach((text, index) => add("claim", index + 1, text));
  (document.description ?? []).forEach((text, index) => add("paragraph", index + 1, text));
  return passages;
}

function clean(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

interface Chunk {
  kind: "abstract" | "claim" | "paragraph";
  lines: string[];
}

/**
 * Split pasted patent text into abstract, claims and description paragraphs.
 *
 * - Paragraph markers like [0012] start a new description paragraph and are kept.
 * - Numbered claims ("1. ...") start a new claim; a "Claims" heading also switches
 *   section, so claim numbering is preserved in the passage text.
 * - Section headings (Abstract, Claims, Description, ...) are recognised on their
 *   own line and are not emitted as passages.
 * - Blank lines separate blocks; continuation lines inside a block are joined
 *   with a single space.
 */
export function segmentPatentText(raw: string): PatentDocument {
  const text = (raw ?? "").replace(/\r\n?/g, "\n");
  const chunks: Chunk[] = [];
  const open: { current: Chunk | null } = { current: null };
  let section: Section = "unknown";

  const flush = () => {
    const current = open.current;
    if (current && current.lines.length > 0) chunks.push(current);
    open.current = null;
  };
  const start = (kind: Chunk["kind"], line: string) => {
    flush();
    open.current = { kind, lines: [line] };
  };
  const append = (kind: Chunk["kind"], line: string) => {
    const current = open.current;
    if (!current) {
      start(kind, line);
      return;
    }
    current.lines.push(line);
  };

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = headingSection(line);
    if (heading) {
      flush();
      section = heading;
      continue;
    }
    const isParagraph = PARAGRAPH_MARKER.test(line);
    const isClaimStart = CLAIM_START.test(line);

    if (isParagraph) {
      section = "description";
      start("paragraph", line);
      continue;
    }
    if (isClaimStart && section !== "description") {
      section = "claims";
      start("claim", line);
      continue;
    }
    if (section === "abstract") {
      append("abstract", line);
      continue;
    }
    if (section === "claims") {
      const current = open.current;
      if (current && current.kind === "claim") current.lines.push(line);
      else start("claim", line);
      continue;
    }
    // Description or unknown text without a marker: a paragraph.
    const current = open.current;
    if (current && current.kind === "paragraph") current.lines.push(line);
    else start("paragraph", line);
  }
  flush();

  const abstractParts: string[] = [];
  const claims: string[] = [];
  const description: string[] = [];
  for (const chunk of chunks) {
    const body = clean(chunk.lines.join(" "));
    if (!body) continue;
    if (chunk.kind === "abstract") abstractParts.push(body);
    else if (chunk.kind === "claim") claims.push(body);
    else description.push(body);
  }
  const abstract = abstractParts.length > 0 ? abstractParts.join(" ") : null;
  return { abstract, claims, description };
}
