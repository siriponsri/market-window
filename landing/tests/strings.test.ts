import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { strings, type StringKey, type Localized } from "../src/strings";

const root = fileURLToPath(new URL("../", import.meta.url));
const landingHtml = readFileSync(`${root}index.html`, "utf8");
const pages: Array<[string, string]> = [["index.html", landingHtml]];

const FORBIDDEN_SEPARATORS = [/\u2014/, /\u2013/, /\u00b7/, /\u2022/, /--/];
const keys = Object.keys(strings) as StringKey[];

// Keys whose only consumers are page metadata or Svelte components, so they never appear in HTML.
const RUNTIME_ONLY = new Set<StringKey>(["lang.group", "meta.landing.title", "meta.landing.desc"]);

function stripComments(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, "");
}

function tags(html: string): string[] {
  return stripComments(html).match(/<[a-z][^>]*>/gi) ?? [];
}

function attr(tag: string, name: string): string | null {
  const m = new RegExp(`\\b${name}="([^"]*)"`, "i").exec(tag);
  return m ? m[1] : null;
}

describe("strings", () => {
  it("has a non-empty Thai and English value for every key", () => {
    expect(keys.length).toBeGreaterThan(40);
    for (const key of keys) {
      const entry: Localized = strings[key];
      for (const lang of ["th", "en"] as const) {
        const value = entry[lang];
        expect(typeof value, `${key}.${lang}`).toBe("string");
        expect(value.trim().length, `${key}.${lang}`).toBeGreaterThan(0);
        expect(value, `${key}.${lang} leading or trailing space`).toBe(value.trim());
      }
    }
  });

  it("uses no em dash, en dash, middle dot, bullet or double hyphen in any value", () => {
    const hits: string[] = [];
    for (const key of keys) {
      for (const lang of ["th", "en"] as const) {
        for (const pattern of FORBIDDEN_SEPARATORS) {
          if (pattern.test(strings[key][lang])) hits.push(`${key}.${lang} matches ${String(pattern)}`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it("keeps Thai and English values distinct where a translation is expected", () => {
    // Proper nouns and short labels may be identical; body copy should not be.
    const checkKeys: StringKey[] = ["hero.title.l1", "hero.sub", "monitor.p", "proof.caveat.body", "close.sub"];
    for (const key of checkKeys) {
      expect(strings[key].th).not.toBe(strings[key].en);
      expect(/[\u0E00-\u0E7F]/.test(strings[key].th), `${key}.th contains Thai`).toBe(true);
    }
  });
});

describe("static HTML and string catalogue stay in sync", () => {
  it("references only keys that exist and uses the English value as the no-JS text", () => {
    for (const [name, html] of pages) {
      let textRefs = 0;
      let ariaRefs = 0;
      for (const tag of tags(html)) {
        const textKey = attr(tag, "data-i18n");
        const ariaKey = attr(tag, "data-i18n-aria");
        if (textKey) {
          textRefs++;
          expect(textKey in strings, `${name}: unknown data-i18n key ${textKey}`).toBe(true);
          const m = new RegExp(`<[a-z0-9]+[^>]*\\bdata-i18n="${textKey}"[^>]*>([^<]*)</`, "i").exec(stripComments(html));
          expect(m, `${name}: ${textKey} must wrap plain text`).not.toBeNull();
          expect((m?.[1] ?? "").trim(), `${name}: static English text for ${textKey}`).toBe(strings[textKey as StringKey].en);
        }
        if (ariaKey) {
          ariaRefs++;
          expect(ariaKey in strings, `${name}: unknown data-i18n-aria key ${ariaKey}`).toBe(true);
          expect(attr(tag, "aria-label"), `${name}: static aria-label for ${ariaKey}`).toBe(strings[ariaKey as StringKey].en);
        }
      }
      expect(textRefs, `${name}: text bindings`).toBeGreaterThan(50);
      expect(ariaRefs, `${name}: aria bindings`).toBeGreaterThan(0);
    }
  });

  it("uses every catalogue key somewhere", () => {
    const unused = keys.filter((key) => !RUNTIME_ONLY.has(key) && !landingHtml.includes(`"${key}"`));
    expect(unused).toEqual([]);
  });

  it("keeps visible HTML free of separator glyphs", () => {
    for (const [name, html] of pages) {
      const source = stripComments(html);
      for (const pattern of FORBIDDEN_SEPARATORS) {
        if (pattern.source === "--") {
          // Double hyphen is only forbidden in text content; attribute values and CSP-free markup are checked too.
          const noTags = source.replace(/<[^>]*>/g, " ");
          expect(pattern.test(noTags), `${name} visible text matches ${String(pattern)}`).toBe(false);
        } else {
          expect(pattern.test(source), `${name} matches ${String(pattern)}`).toBe(false);
        }
      }
    }
  });

  it("has no inline styles, inline event handlers or inline scripts (strict CSP)", () => {
    for (const [name, html] of pages) {
      for (const tag of tags(html)) {
        expect(/\sstyle\s*=/i.test(tag), `${name}: inline style in ${tag.slice(0, 60)}`).toBe(false);
        expect(/\son[a-z]+\s*=/i.test(tag), `${name}: inline handler in ${tag.slice(0, 60)}`).toBe(false);
      }
      const scripts = stripComments(html).match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
      expect(scripts.length, `${name}: has a module entry`).toBeGreaterThan(0);
      for (const s of scripts) {
        expect(/\bsrc="/.test(s), `${name}: script must be external`).toBe(true);
        expect(s.replace(/<script\b[^>]*>/i, "").replace(/<\/script>/i, "").trim(), `${name}: inline script body`).toBe("");
      }
      expect(/<style\b/i.test(html), `${name}: inline style block`).toBe(false);
    }
  });
});
