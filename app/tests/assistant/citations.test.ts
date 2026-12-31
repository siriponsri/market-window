import { describe, expect, it } from "vitest";
import { parseCitations } from "../../src/lib/assistant/citations.ts";

describe("parseCitations", () => {
  it("splits plain text and valid fact ids", () => {
    const tokens = parseCitations("The patent expires in 2031 [F3].");
    expect(tokens).toEqual([
      { type: "text", text: "The patent expires in 2031 " },
      { type: "cite", id: "F3", raw: "[F3]" },
      { type: "text", text: "." },
    ]);
  });

  it("handles adjacent citations", () => {
    const tokens = parseCitations("Two sources [F1][F2] agree.");
    expect(tokens).toEqual([
      { type: "text", text: "Two sources " },
      { type: "cite", id: "F1", raw: "[F1]" },
      { type: "cite", id: "F2", raw: "[F2]" },
      { type: "text", text: " agree." },
    ]);
  });

  it("handles comma separated citation groups", () => {
    const tokens = parseCitations("See [F2, F4].");
    expect(tokens.filter((token) => token.type === "cite")).toEqual([
      { type: "cite", id: "F2", raw: "[F2]" },
      { type: "cite", id: "F4", raw: "[F4]" },
    ]);
  });

  it("keeps unknown ids and non-citation brackets as tokens for plain rendering", () => {
    const tokens = parseCitations("Unknown [F99] and [note] stay text.");
    expect(tokens).toEqual([
      { type: "text", text: "Unknown " },
      { type: "cite", id: "F99", raw: "[F99]" },
      { type: "text", text: " and [note] stay text." },
    ]);
  });

  it("never turns HTML in model text into markup tokens", () => {
    const answer = '<script>alert("x")</script> [F1] <img src=x onerror=alert(1)>';
    const tokens = parseCitations(answer);
    expect(tokens[0]).toEqual({ type: "text", text: '<script>alert("x")</script> ' });
    expect(tokens[2]).toEqual({ type: "text", text: ' <img src=x onerror=alert(1)>' });
    expect(tokens.filter((token) => token.type === "cite")).toEqual([{ type: "cite", id: "F1", raw: "[F1]" }]);
    expect(tokens.map((token) => (token.type === "text" ? token.text : token.raw)).join("")).toBe(answer);
  });

  it("returns an empty list for an empty answer", () => {
    expect(parseCitations("")).toEqual([]);
  });
});
