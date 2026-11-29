import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { MEMBERS, PackError, openPack } from "../src/lib/packReader.ts";
import pins from "../pins.json";
import { FIXTURE_DIR, FULL_PACK_DIR, dirReader, fixturePin, rehash, sha } from "./helpers.ts";

const pin = fixturePin();

describe("pack reader: verified open", () => {
  it("opens the fictional replay fixture and reports counts", async () => {
    const pack = await openPack(dirReader(FIXTURE_DIR), [pin]);
    expect(pack.metadata.release_id).toBe("fictional-replay");
    expect(pack.identities).toHaveLength(5);
    expect(pack.queues[0].capacity).toBe(1);
    expect(pack.manifestSha256).toBe(pin);
  });

  it.skipIf(!FULL_PACK_DIR || !existsSync(FULL_PACK_DIR))(
    "opens the full Track A pack: 651 drugs, 130 slots per horizon",
    async () => {
      const trackPin = sha(readFileSync(join(FULL_PACK_DIR, "manifest.json")));
      expect([pins.packs["track-a-v1"], pins.packs["track-a-v1-names"]]).toContain(trackPin);
      const pack = await openPack(dirReader(FULL_PACK_DIR), [trackPin]);
      expect(pack.identities).toHaveLength(651);
      expect(pack.queues.map((q) => q.capacity)).toEqual([130, 130]);
      expect(pack.queues.map((q) => q.slots.length)).toEqual([130, 130]);
      expect(pack.metadata.horizons.map((h) => h.ends_on)).toEqual(["2027-11-27", "2028-11-27"]);
    },
  );
});

describe("pack reader: tamper rejected", () => {
  it("rejects a manifest that is not the trusted pin", async () => {
    await expect(openPack(dirReader(FIXTURE_DIR), ["0".repeat(64)])).rejects.toThrow("Trusted manifest SHA-256 mismatch");
  });

  it("rejects a changed manifest byte", async () => {
    const original = new Uint8Array(readFileSync(join(FIXTURE_DIR, "manifest.json")));
    original[original.length - 2] ^= 1;
    await expect(openPack(dirReader(FIXTURE_DIR, { "manifest.json": original }), [pin])).rejects.toThrow(PackError);
  });

  for (const name of MEMBERS) {
    it(`rejects one flipped byte in ${name}`, async () => {
      const bytes = new Uint8Array(readFileSync(join(FIXTURE_DIR, name)));
      bytes[0] ^= 1;
      await expect(openPack(dirReader(FIXTURE_DIR, { [name]: bytes }), [pin])).rejects.toThrow(/mismatch/);
    });
  }

  it("rejects a truncated member", async () => {
    const bytes = new Uint8Array(readFileSync(join(FIXTURE_DIR, "roster.jsonl"))).slice(0, 10);
    await expect(openPack(dirReader(FIXTURE_DIR, { "roster.jsonl": bytes }), [pin])).rejects.toThrow(/mismatch/);
  });

  it("rejects a missing member", async () => {
    const inner = dirReader(FIXTURE_DIR);
    const read = async (name: string, cap: number) => {
      if (name === "queue-24.json") throw new Error("gone");
      return inner(name, cap);
    };
    await expect(openPack(read, [pin])).rejects.toThrow();
  });
});

describe("pack reader: reveal-only fields refused even under a recomputed manifest", () => {
  it("refuses first_final_anda_date added to an identity row", async () => {
    const { overrides, pin: forged } = rehash(FIXTURE_DIR, (name, text) =>
      name === "identities.json"
        ? text.replace('"drug_id":"FICTIONAL SAMPLE 1"', '"drug_id":"FICTIONAL SAMPLE 1","first_final_anda_date":"2014-06-01"')
        : text,
    );
    await expect(openPack(dirReader(FIXTURE_DIR, overrides), [forged])).rejects.toThrow(/Reveal-only field refused/);
  });

  it("refuses a sixth source describing a later outcome", async () => {
    const { overrides, pin: forged } = rehash(FIXTURE_DIR, (name, text) => {
      if (name !== "pack.json") return text;
      const meta = JSON.parse(text);
      meta.sources.push({
        canonical_url: null,
        edition: "1.0.0",
        evidence_through: "2014-06-01",
        issuer: "Market Window fictional fixture",
        member: "fictional-event.json",
        published_on: "2014-06-01",
        retrieved_on: "2014-06-01",
        sha256: "a".repeat(64),
        source_id: "outcome",
      });
      return JSON.stringify(meta);
    });
    await expect(openPack(dirReader(FIXTURE_DIR, overrides), [forged])).rejects.toThrow(/Unexpected default source inventory/);
  });

  it("refuses a default source dated after the cutoff", async () => {
    const { overrides, pin: forged } = rehash(FIXTURE_DIR, (name, text) =>
      name === "pack.json" ? text.replace(/"evidence_through":"2014-01-01"/, '"evidence_through":"2014-06-01"') : text,
    );
    await expect(openPack(dirReader(FIXTURE_DIR, overrides), [forged])).rejects.toThrow();
  });

  it("refuses an unknown field in any nested object", async () => {
    const { overrides, pin: forged } = rehash(FIXTURE_DIR, (name, text) =>
      name === "forecast-12.json" ? text.replace('"claims":{', '"claims":{"snippet":"x",') : text,
    );
    await expect(openPack(dirReader(FIXTURE_DIR, overrides), [forged])).rejects.toThrow(/Unknown field/);
  });

  it("refuses a manifest that lists a reveal member", async () => {
    const manifest = JSON.parse(readFileSync(join(FIXTURE_DIR, "manifest.json"), "utf8"));
    manifest.files["reveal.json"] = { sha256: "b".repeat(64), size_bytes: 1 };
    const bytes = new TextEncoder().encode(JSON.stringify(manifest) + "\n");
    await expect(openPack(dirReader(FIXTURE_DIR, { "manifest.json": bytes }), [sha(bytes)])).rejects.toThrow(
      /Reveal-only field refused|Unknown field/,
    );
  });

  it("refuses a reveal payload offered as the default manifest", async () => {
    const reveal = new Uint8Array(readFileSync(join(FIXTURE_DIR, "../reveal.json")));
    await expect(openPack(dirReader(FIXTURE_DIR, { "manifest.json": reveal }), [sha(reveal)])).rejects.toThrow(PackError);
  });
});
