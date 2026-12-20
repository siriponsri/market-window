// Minimal namespace-agnostic XML reader for OPS responses.
// No third-party dependency: OPS payloads are small, well-formed XML and we
// only need elements, attributes, text content and descendant lookup.

export interface XmlNode {
  name: string;
  local: string;
  attrs: Record<string, string>;
  content: Array<string | XmlNode>;
}

function localName(name: string): string {
  const colon = name.indexOf(":");
  return colon === -1 ? name : name.slice(colon + 1);
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function decodeEntities(text: string): string {
  if (!text.includes("&")) return text;
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g, (whole, body: string) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return whole;
        }
      }
      return whole;
    }
    const named = NAMED_ENTITIES[body.toLowerCase()];
    return named !== undefined ? named : whole;
  });
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const pattern = /([^\s=/]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    const value = match[2] !== undefined ? match[2] : match[3] ?? "";
    attrs[match[1]] = decodeEntities(value);
  }
  return attrs;
}

function appendText(node: XmlNode, text: string): void {
  if (!text) return;
  const last = node.content[node.content.length - 1];
  if (typeof last === "string") node.content[node.content.length - 1] = last + text;
  else node.content.push(text);
}

/** Parse an XML document and return its root element, or null when unreadable. */
export function parseXml(input: string): XmlNode | null {
  if (typeof input !== "string" || !input.trim()) return null;
  const xml = input.replace(/^\uFEFF/, "");
  const n = xml.length;
  let i = 0;
  const root: XmlNode = { name: "#root", local: "#root", attrs: {}, content: [] };
  const stack: XmlNode[] = [root];

  while (i < n) {
    if (xml[i] === "<") {
      if (xml.startsWith("<!--", i)) {
        const end = xml.indexOf("-->", i + 4);
        i = end === -1 ? n : end + 3;
        continue;
      }
      if (xml.startsWith("<![CDATA[", i)) {
        const end = xml.indexOf("]]>", i + 9);
        const raw = xml.slice(i + 9, end === -1 ? n : end);
        appendText(stack[stack.length - 1], raw);
        i = end === -1 ? n : end + 3;
        continue;
      }
      if (xml.startsWith("<?", i)) {
        const end = xml.indexOf("?>", i + 2);
        i = end === -1 ? n : end + 2;
        continue;
      }
      if (xml.startsWith("<!", i)) {
        // DOCTYPE or other declaration: skip to the closing angle bracket,
        // accounting for an internal subset in square brackets.
        let j = i + 2;
        let depth = 0;
        while (j < n) {
          const c = xml[j];
          if (c === "[") depth += 1;
          else if (c === "]") depth = Math.max(0, depth - 1);
          else if (c === ">" && depth === 0) break;
          j += 1;
        }
        i = j < n ? j + 1 : n;
        continue;
      }
      if (xml.startsWith("</", i)) {
        const end = xml.indexOf(">", i + 2);
        const name = xml.slice(i + 2, end === -1 ? n : end).trim();
        if (stack.length > 1) {
          const top = stack[stack.length - 1];
          // Tolerate malformed nesting by popping until the matching opening tag.
          let target = stack.length - 1;
          while (target > 0 && stack[target].name !== name) target -= 1;
          stack.length = target > 0 ? target : stack.length - 1;
          void top;
        }
        i = end === -1 ? n : end + 1;
        continue;
      }

      // Opening or self-closing tag. Find '>' outside quoted attribute values.
      let j = i + 1;
      let quote: string | null = null;
      while (j < n) {
        const c = xml[j];
        if (quote) {
          if (c === quote) quote = null;
        } else if (c === '"' || c === "'") {
          quote = c;
        } else if (c === ">") {
          break;
        }
        j += 1;
      }
      if (j >= n) break;
      const raw = xml.slice(i + 1, j).trim();
      i = j + 1;
      if (!raw) continue;
      const selfClosing = raw.endsWith("/");
      const body = selfClosing ? raw.slice(0, -1).trim() : raw;
      const nameMatch = /^([^\s/>]+)/.exec(body);
      if (!nameMatch) continue;
      const name = nameMatch[1];
      const node: XmlNode = {
        name,
        local: localName(name),
        attrs: parseAttrs(body.slice(name.length)),
        content: [],
      };
      stack[stack.length - 1].content.push(node);
      if (!selfClosing) stack.push(node);
      continue;
    }

    const next = xml.indexOf("<", i);
    const rawText = xml.slice(i, next === -1 ? n : next);
    appendText(stack[stack.length - 1], decodeEntities(rawText));
    i = next === -1 ? n : next;
  }

  for (const item of root.content) {
    if (typeof item !== "string") return item;
  }
  return null;
}

function walk(node: XmlNode, visit: (child: XmlNode) => void): void {
  for (const item of node.content) {
    if (typeof item === "string") continue;
    visit(item);
    walk(item, visit);
  }
}

/** All descendant elements with the given local name (document order). */
export function findAll(node: XmlNode | null | undefined, local: string): XmlNode[] {
  const out: XmlNode[] = [];
  if (!node) return out;
  walk(node, (child) => {
    if (child.local === local) out.push(child);
  });
  return out;
}

/** First descendant element with the given local name. */
export function findFirst(node: XmlNode | null | undefined, local: string): XmlNode | null {
  if (!node) return null;
  const found = findAll(node, local);
  return found.length > 0 ? found[0] : null;
}

/** Direct child elements with the given local name. */
export function childElements(node: XmlNode | null | undefined, local?: string): XmlNode[] {
  const out: XmlNode[] = [];
  if (!node) return out;
  for (const item of node.content) {
    if (typeof item === "string") continue;
    if (!local || item.local === local) out.push(item);
  }
  return out;
}

/** All text inside an element (decoded, document order), whitespace preserved. */
export function rawText(node: XmlNode | null | undefined): string {
  if (!node) return "";
  let out = "";
  for (const item of node.content) {
    if (typeof item === "string") out += item;
    else out += rawText(item);
  }
  return out;
}

/** Text collapsed to single spaces. */
export function cleanText(node: XmlNode | null | undefined): string {
  return rawText(node).replace(/\s+/g, " ").trim();
}
