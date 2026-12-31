import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, configureFetcher, resetFetcher } from "../../src/lib/live/fetcher.ts";
import { EPO_NOT_CONFIGURED, EPO_SOURCE } from "../../src/lib/live/epo.ts";
import { rankPassages } from "../../src/lib/passages/rank.ts";
import {
  loadEpoPassages,
  passagesFromEpo,
  passagesFromPasted,
  sourceFromPaste,
} from "../../src/lib/passages/source.ts";
import claimsFixture from "../live/fixtures/epo/epo-claims.json";
import descriptionFixture from "../live/fixtures/epo/epo-description.json";

const BASE = "https://market-window-live-api.example.workers.dev";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const PASTED = [
  "Claims",
  "1. A water filter cartridge with a porous ceramic core.",
  "",
  "Description",
  "[0001] A water filter cartridge has a cylindrical housing.",
  "[0002] The porous ceramic core sits inside the housing.",
].join("\n");

describe("passage sources", () => {
  beforeEach(() => {
    resetFetcher();
    clearCache();
    configureFetcher({ now: () => new Date("2026-12-20T10:00:00.000Z"), sleep: async () => {} });
  });

  afterEach(() => {
    resetFetcher();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("builds passages from pasted text with locators kept", () => {
    const passages = passagesFromPasted(PASTED);
    expect(passages.map((p) => p.locator)).toEqual(["Claim 1", "[0001]", "[0002]"]);
    expect(sourceFromPaste(passages)).toEqual({ kind: "paste", passageCount: 3 });
    expect(passagesFromPasted("   ")).toEqual([]);
    expect(rankPassages("porous ceramic", passages, 3)[0].locator).toBe("[0002]");
  });

  it("returns the not-configured envelope and the paste path still ranks", async () => {
    vi.stubEnv("VITE_MW_API_BASE", "");
    const fetchMock = vi.fn();
    configureFetcher({ fetchImpl: fetchMock });

    const result = await loadEpoPassages("EP2821418B1");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.passages).toEqual([]);
    expect(result.source).toBeNull();
    expect(result.error?.error).toBe(EPO_NOT_CONFIGURED);
    expect(result.error?.source).toBe(EPO_SOURCE);

    // Fallback to pasted patent text keeps the locator usable.
    const fallback = passagesFromPasted(PASTED);
    const ranked = rankPassages("porous ceramic cartridge", fallback, 3);
    expect(ranked).toHaveLength(3);
    expect(ranked.every((row) => row.locator.length > 0)).toBe(true);
  });

  it("builds passages and source info from EPO envelopes", async () => {
    vi.stubEnv("VITE_MW_API_BASE", BASE);
    configureFetcher({
      fetchImpl: async (url) => {
        if (url.includes("/claims/")) return jsonResponse(claimsFixture);
        if (url.includes("/description/")) return jsonResponse(descriptionFixture);
        throw new Error(`unexpected URL ${url}`);
      },
    });

    const result = await loadEpoPassages("US8617595");
    expect(result.error).toBeNull();
    expect(result.passages.map((p) => p.locator)).toEqual([
      "Claim 1",
      "Claim 2",
      "[0001]",
      "[0002]",
    ]);
    expect(result.source).toMatchObject({
      kind: "epo",
      used: "EP2821418B1",
      requested: "US8617595",
      source: "EPO Open Patent Services (OPS v3.2)",
      fetchedAt: "2026-12-20T10:00:00.000Z",
      passageCount: 4,
    });
  });

  it("keeps claims passages and reports a partial envelope when description fails", async () => {
    vi.stubEnv("VITE_MW_API_BASE", BASE);
    configureFetcher({
      fetchImpl: async (url) => {
        if (url.includes("/claims/")) return jsonResponse(claimsFixture);
        return jsonResponse(
          {
            data: null,
            source: EPO_SOURCE,
            url,
            fetchedAt: "2026-12-20T10:00:00.000Z",
            error: "description unavailable",
          },
          502,
        );
      },
      sleep: async () => {},
    });

    const result = await loadEpoPassages("US8617595");
    expect(result.error?.error).toContain("description unavailable");
    // Partial data is attached so the shared envelope notice can render the warning.
    expect(result.error?.data).not.toBeNull();
    expect(result.source?.used).toBe("EP2821418B1");
    expect(result.passages.map((p) => p.locator)).toEqual(["Claim 1", "Claim 2"]);
  });

  it("falls back to plain text when EPO paragraphs arrays are absent", () => {
    const passages = passagesFromEpo(
      {
        requested: "EP1",
        used: "EP1",
        usedReason: "test",
        kind: "claims",
        paragraphs: [],
        text: "1. A claimed compound.",
      },
      {
        requested: "EP1",
        used: "EP1",
        usedReason: "test",
        kind: "description",
        paragraphs: [],
        text: "[0001] A description paragraph.\n\n[0002] Another paragraph.",
      },
    );
    expect(passages.map((p) => p.locator)).toEqual(["Claim 1", "[0001]", "[0002]"]);
  });
});
