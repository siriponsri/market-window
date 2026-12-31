import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { APP_ROUTE } from "../src/lib/routes";
import { strings } from "../src/strings";

const root = fileURLToPath(new URL("../", import.meta.url));
const landingHtml = readFileSync(`${root}index.html`, "utf8");
const viteConfig = readFileSync(`${root}vite.config.ts`, "utf8");
const builtHtml = existsSync(`${root}dist/index.html`) ? readFileSync(`${root}dist/index.html`, "utf8") : null;

function visibleText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ");
}

describe("public route at /", () => {
  it("ships readable English content in the static HTML, before JavaScript runs", () => {
    const text = visibleText(landingHtml);
    expect(landingHtml).toMatch(/<html lang="en">/);
    for (const key of ["hero.title.l1", "hero.title.l2", "close.legal", "proof.title"] as const) {
      expect(text, `${key} present without JS`).toContain(strings[key].en);
    }
    expect(text).toContain("132");
    expect(text).toContain(strings["cta.app"].en);
    expect(text).not.toContain(strings["cta.app"].th);
  });

  it("links only to the app and the manual in static and built HTML", () => {
    for (const [name, html] of [["index.html", landingHtml], ...(builtHtml ? [["dist/index.html", builtHtml]] : [])] as Array<[string, string]>) {
      const hrefs = [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/g)]
        .map((m) => m[1])
        .filter((href) => !href.startsWith("#") && !href.startsWith("https://"));
      expect(hrefs.length, `${name} entry links`).toBeGreaterThan(0);
      expect(new Set(hrefs), `${name} entry destinations`).toEqual(new Set([APP_ROUTE, "/manual/", "/app/#/drug/U%3A53AXN4NNHX/", ...["metformin", "sitagliptin", "atorvastatin"].map(drug => APP_ROUTE + "#/live/" + drug)]));
      expect(html, `${name} English entry label`).toContain(strings["cta.app"].en);
    }
  });

  it("builds the landing and the manual, and no other page", () => {
    expect(viteConfig).toContain('new URL("./index.html", import.meta.url)');
    const inputs = [...viteConfig.matchAll(/new URL\("\.\/([a-z]+)\/index\.html"/g)].map((m) => m[1]);
    expect(inputs).toEqual(["manual"]);
    if (builtHtml) {
      const extraPages = readdirSync(`${root}dist`, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && entry.name !== "assets" && entry.name !== "shots")
        .map((entry) => entry.name);
      expect(extraPages, "dist has no other HTML page").toEqual(["manual"]);
    }
  });

  it("keeps the strict CSP and progressive-enhancement hooks on the static page", () => {
    expect(landingHtml).toContain('<script type="module" src="/src/landing/main.ts">');
    expect(landingHtml).toContain('data-island="lang-toggle"');
    expect(landingHtml).toContain('class="scene-svg"');
    const headers = readFileSync(`${root}public/_headers`, "utf8");
    expect(headers).toContain("script-src 'self'");
    expect(headers).toContain("form-action 'none'");
  });
});
