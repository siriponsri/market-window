import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

// A colour token that nobody defines falls back to one fixed colour, which then ignores the dark theme.
describe("CSS tokens", () => {
  const src = resolve(__dirname, "../src");
  const text = (readdirSync(src, { recursive: true }) as string[])
    .filter((name) => /\.(svelte|css|ts)$/.test(name))
    .map((name) => readFileSync(join(src, name), "utf8"))
    .join("\n");

  it("uses only tokens that are defined somewhere in the app", () => {
    // A definition is `--name:`, `style:--name=` or `setProperty("--name", …)`; `var(--name, fallback)` is a use.
    const defined = new Set([...text.matchAll(/(?<!var\()(--[\w-]+)["'`]?\s*[:=,]/g)].map((match) => match[1]));
    const used = new Set([...text.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]));
    expect(used.size).toBeGreaterThan(20);
    expect([...used].filter((token) => !defined.has(token))).toEqual([]);
  });
});
