import { describe, expect, it } from "vitest";
import { fileFor, readIndex } from "../src/lib/documents.ts";

describe("PDF documents", () => {
  const raw = { g3: "a", files: { "dossier|U:1|th": ["dossier/x-1-th.pdf", 10], "fto|U:1|th": ["../evil.pdf", 10] } };
  it("refuses an index made from other evidence", () => {
    expect(readIndex(raw, "b")).toBeNull();
    expect(readIndex("<html>", "a")).toBeNull();
    expect(readIndex(null, "a")).toBeNull();
  });
  it("offers only files that the index names at a safe path", () => {
    const index = readIndex(raw, "a")!;
    expect(fileFor(index, "dossier", "U:1", "th")).toEqual({ href: "/documents/dossier/x-1-th.pdf", bytes: 10 });
    expect(fileFor(index, "dossier", "U:1", "en")).toBeNull();
    expect(fileFor(index, "fto", "U:1", "th")).toBeNull();
  });
});
