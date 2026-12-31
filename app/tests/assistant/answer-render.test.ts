import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import AssistantAnswer from "../../src/components/assistant/AssistantAnswer.svelte";
import { LIVE5_STRINGS } from "../../src/lib/strings/live5.ts";
import type { AssistantFact } from "../../src/lib/assistant/context.ts";

const facts: AssistantFact[] = [
  {
    id: "F1",
    text: "Patent 1111111, expiry 2031-08-24.",
    source: "openFDA Orange Book",
    url: "https://api.fda.gov/drug/drugsfda.json?search=openfda.generic_name:metformin",
    fetchedAt: "2026-12-20T10:00:00.000Z",
  },
];

describe("AssistantAnswer rendering", () => {
  it("turns valid citations into links to the fact's official url", () => {
    const { body } = render(AssistantAnswer, {
      props: { answer: "It expires in 2031 [F1].", facts, model: "openai/gpt-4o-mini" },
    });
    expect(body).toContain('href="https://api.fda.gov/drug/drugsfda.json?search=openfda.generic_name:metformin"');
    expect(body).toContain('rel="noopener noreferrer"');
    expect(body).toMatch(/>\[F1\]<\/a>/);
    expect(body).toContain("It expires in 2031");
  });

  it("leaves unknown ids as plain text without a link", () => {
    const { body } = render(AssistantAnswer, {
      props: { answer: "Unknown [F99].", facts, model: "m" },
    });
    expect(body).toContain("[F99]");
    expect(body).not.toContain("F99</a>");
    expect(body).not.toContain("F99]</a>");
  });

  it("never produces HTML elements from model text", () => {
    const attack = '<img src=x onerror="alert(1)"> <script>alert(2)</script> [F1]';
    const { body } = render(AssistantAnswer, {
      props: { answer: attack, facts, model: "m" },
    });
    expect(body).not.toContain("<img");
    expect(body).not.toContain("<script");
    expect(body).toContain("&lt;img");
    expect(body).toContain("&lt;script>");
    // The only anchor in the answer body is the citation link for F1.
    const anchors = body.match(/<a\b/g) ?? [];
    expect(anchors).toHaveLength(1);
  });
});

describe("LIVE5_STRINGS", () => {
  it("has both languages for every key and no banned separator glyphs", () => {
    const banned = /[\u00B7\u2022\u2014\u2013]|--/;
    for (const [key, entry] of Object.entries(LIVE5_STRINGS)) {
      expect(key.startsWith("ast"), key).toBe(true);
      expect(entry.en.trim().length, key).toBeGreaterThan(0);
      expect(entry.th.trim().length, key).toBeGreaterThan(0);
      expect(banned.test(entry.en), `${key} en`).toBe(false);
      expect(banned.test(entry.th), `${key} th`).toBe(false);
    }
  });

  it("keeps the required notice text in English", () => {
    expect(LIVE5_STRINGS.astNotice.en).toBe(
      "Your question and the facts listed below are sent to OpenRouter and the model provider you choose, using your key and your credit. Market Window never receives your key.",
    );
  });
});
