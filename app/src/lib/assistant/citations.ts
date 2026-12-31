// Citation parsing for assistant answers (LIVE-5). The model is asked to cite facts as
// [F1]. The answer is split into plain text and citation tokens; the UI builds text nodes
// and a small number of links, never raw HTML.

export type CitationToken =
  | { type: "text"; text: string }
  | { type: "cite"; id: string; raw: string };

/**
 * Split an answer into text and [F#] citation tokens. Supports adjacent citations
 * ("[F1][F2]") and comma-separated groups ("[F1, F2]"). Any other bracket text stays text.
 */
export function parseCitations(answer: string): CitationToken[] {
  const tokens: CitationToken[] = [];
  const pattern = /\[(F\d+(?:\s*,\s*F\d+)*)\]/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(answer)) !== null) {
    if (match.index > last) tokens.push({ type: "text", text: answer.slice(last, match.index) });
    const raw = match[0];
    for (const part of match[1].split(",")) {
      const id = part.trim();
      if (id) tokens.push({ type: "cite", id, raw: `[${id}]` });
    }
    last = match.index + raw.length;
  }
  if (last < answer.length) tokens.push({ type: "text", text: answer.slice(last) });
  return tokens;
}
