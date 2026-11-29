import { beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import pins from "../pins.json";
import samples from "./name-cases.json";
import { webBackend } from "../src/lib/backend.ts";
import { displayName, openPack, openReplayPack, revealReplay } from "../src/lib/packReader.ts";
import { buildNamedDossier, searchNamedDrugs } from "../src/lib/commandViews.ts";
import { dirReader, FIXTURE_DIR, FULL_PACK_DIR, rehash, sha } from "./helpers.ts";

const history = join(FIXTURE_DIR, "../../historical-replay-v1");
const defaults = join(history, "default");
const reveals = join(history, "reveals");
const defaultPins = [pins.packs["historical-replay-v1"]];
const readDefault = dirReader(defaults);
const readReveal = dirReader(reveals);
const readPack = () => openReplayPack(readDefault, defaultPins);
const id = "U:A8910SQJ1U";
const file = "A8910SQJ1U.json";
const raw = readFileSync(join(reveals, file));

describe.skipIf(!FULL_PACK_DIR)("named Track A", () => {
  let pack: Awaited<ReturnType<typeof openPack>>;
  beforeAll(async () => {
    pack = await openPack(dirReader(FULL_PACK_DIR), [pins.packs["track-a-v1-names"]]);
  }, 30_000);
  it("renders a nonempty preferred or roster name for every identity", () => {
    expect(pack.identities).toHaveLength(651);
    expect(pack.names?.rows).toHaveLength(639);
    expect(pack.names?.rows.flatMap((row) => row.synonyms)).toHaveLength(5002);
    for (const row of pack.identities) {
      const name = displayName(pack, row);
      expect(name).toBeTruthy();
      expect(name).not.toMatch(/^U:/);
    }
  });

  it.each(samples)("searches %s", (query, expected) => {
    expect(searchNamedDrugs(pack, query).hits[0].drug_id).toBe(expected);
  });

  it("projects the matched synonym and resolves the preferred name and alias citation", () => {
    const hit = searchNamedDrugs(pack, "Ozempic").hits[0];
    expect(hit).toMatchObject({ drug_id: "U:53AXN4NNHX", display_name: "SEMAGLUTIDE", matched_alias: "OZEMPIC" });
    const view = buildNamedDossier(pack, hit.drug_id)!;
    expect(view.drug.aliases.length).toBeGreaterThan(0);
    expect(view.drug.alias_total).toBeGreaterThanOrEqual(view.drug.aliases.length);
    expect(view.citations.find(({ n }) => n === view.drug.name_cite)).toMatchObject({
      source: { source_id: "fda-unii-names" }, locator: /^line:\d+/,
    });
    expect(searchNamedDrugs(pack, "Semaglutide").hits[0].matched_alias).toBeNull();
  });

  it("rejects a changed names byte and a rehashed extra outcome key", async () => {
    const names = readFileSync(join(FULL_PACK_DIR, "names.json"));
    names[0] ^= 1;
    await expect(openPack(dirReader(FULL_PACK_DIR, { "names.json": names }), [pins.packs["track-a-v1-names"]]))
      .rejects.toThrow(/mismatch/);
    const { overrides, pin } = rehash(FULL_PACK_DIR, (name, text) =>
      name === "names.json" ? text.replace("{", '{"classification":"miss",') : text);
    await expect(openPack(dirReader(FULL_PACK_DIR, overrides), [pin])).rejects.toThrow(/Reveal-only field refused/);
  }, 30_000);
});

describe("historical default and explicit reveal", () => {
  it("opens all default cases without fetching reveals; a reveal leaves defaults unchanged", async () => {
    const read = vi.fn(readReveal);
    const backend = webBackend(dirReader(FIXTURE_DIR), readDefault, read);
    const cases = (await backend.replayCases()).cases;
    expect(cases.map((item) => item.drug_id)).toEqual(Object.keys(pins.reveals));
    const expected = ["miss", "false_alarm", "catch"];
    for (const [i, row] of cases.entries()) {
      const before = await backend.replayCase(row.drug_id);
      expect(before?.citations.map(({ n, source }) => [n, source.source_id])).toEqual([
        [1, "orange-book-2013-08"], [2, "orange-book-2013-08"],
      ]);
      expect(JSON.stringify([before, cases])).not.toMatch(/first_final_anda_date|classification|development_rank|evp-development|fda-approval-letter|retrieved_on|2016-01-01|2026-11-29/);
      expect(read).toHaveBeenCalledTimes(i);
      const revealed = await backend.reveal(row.drug_id);
      expect(revealed.classification).toBe(expected[i]);
      expect(revealed.citations).toHaveLength(expected[i] === "false_alarm" ? 1 : 2);
      expect(await backend.replayCase(row.drug_id)).toEqual(before);
    }
    expect(read).toHaveBeenCalledTimes(3);
    expect(await backend.replayCase("unknown")).toBeNull();
    await expect(backend.reveal("unknown")).rejects.toThrow(/Unknown replay identity/);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it("rejects a tampered default even under a rehashed manifest", async () => {
    const { overrides, pin } = rehash(defaults, (name, text) =>
      name === "replay.json" ? text.replace("Solifenacin", "Solifenacin outcome 2014-04-02") : text);
    await expect(openReplayPack(dirReader(defaults, overrides), [pin])).rejects.toThrow(/Unpinned replay default member/);
  });

  it("rejects a reveal field in historical defaults even under a rehashed manifest", async () => {
    const { overrides, pin } = rehash(defaults, (name, text) =>
      name === "replay.json" ? text.replace("{", '{"first_final_anda_date":"2014-04-02",') : text);
    await expect(openReplayPack(dirReader(defaults, overrides), [pin])).rejects.toThrow();
  });

  it("rejects a bad SHA, wrong selection and wrong requested horizon", async () => {
    const pack = await readPack();
    const changed = new Uint8Array(raw);
    changed[1] ^= 1;
    await expect(revealReplay(pack, dirReader(reveals, { [file]: changed }), pins.reveals[id], id, 24))
      .rejects.toThrow(/Reveal SHA-256 mismatch/);
    await expect(revealReplay(pack, readReveal, pins.reveals[id], id, 12)).rejects.toThrow(/Unknown replay horizon/);
    await expect(revealReplay(pack, async () => raw, pins.reveals[id], "U:AZV954TZ9N", 24))
      .rejects.toThrow(/another selection/);
  });

  it("rejects duplicate reveal fields under a matching hash", async () => {
    const bytes = Buffer.from(raw.toString().replace("{", '{"classification":"catch",'));
    await expect(revealReplay(await readPack(), async () => bytes, sha(bytes), id, 24)).rejects.toThrow(/Duplicate field/);
  });

  it.each([
    ["default_manifest_sha256", "0".repeat(64), /another selection/],
    ["drug_id", "U:XXXXXXXXXX", /another selection/],
    ["horizon_months", 12, /another selection/],
    ["classification", "catch", /historical result scope/],
    ["first_final_anda_date", "2013-12-31", /historical result scope/],
    ["extra", "value", /Unknown field/],
  ])("checks semantics after hashing a reveal with an altered %s", async (field, value, error) => {
    const data = JSON.parse(raw.toString());
    data[field] = value;
    const bytes = Buffer.from(JSON.stringify(data));
    await expect(revealReplay(await readPack(), async () => bytes, sha(bytes), id, 24)).rejects.toThrow(error);
  });
});
