import { describe, expect, it } from "vitest";
import { apply, createPack, deviceStore, groups, previousKey, readPack, undo, type Store } from "../../src/lib/workspace/index.ts";

class Memory implements Store {
  data = new Map<string, string>(); failAt = 0; writes = 0;
  get length() { return this.data.size; }
  key(i: number) { return [...this.data.keys()][i] ?? null; }
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { if (++this.writes === this.failAt) throw Error("write"); this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}
const name = "market-window:g3:1:a:imports";
const app = { packDigest: "edition", releaseId: "release" };
async function fixture() { const s = new Memory(); s.setItem(name, '{"x":1}'); s.setItem("mw-openrouter-key", "secret"); return createPack(s, app, "mine", "", [...groups]); }
describe("workspace files", () => {
  it("round trips, excludes the key and supports undo", async () => {
    const pack = await fixture(); expect(JSON.stringify(pack)).not.toContain("secret");
    const checked = await readPack(JSON.stringify(pack)); const target = new Memory();
    target.setItem(name, '{"x":2}'); expect(await apply(target, checked, ["portfolio"])).toBe(1);
    expect(target.getItem(name)).toBe('{"x":1}'); await undo(target); expect(target.getItem(name)).toBe('{"x":2}'); expect(target.getItem(previousKey)).toBeNull();
  });
  it("rejects damage, wrong version, forbidden names, duplicates and oversized files", async () => {
    const p = await fixture();
    const altered = structuredClone(p); altered.records[0].value = '{"x":2}'; await expect(readPack(JSON.stringify(altered))).rejects.toThrow("hash");
    await expect(readPack(JSON.stringify({ ...p, version: 2 }))).rejects.toThrow("version");
    const forbidden = structuredClone(p); forbidden.records[0].name = "mw-openrouter-key"; await expect(readPack(JSON.stringify(forbidden))).rejects.toThrow("name");
    await expect(readPack(JSON.stringify({ ...p, records: [p.records[0], p.records[0]] }))).rejects.toThrow("duplicate");
    await expect(readPack(" ".repeat(10_000_001))).rejects.toThrow("size");
  });
  it("restores all records and the previous undo copy when a write fails", async () => {
    const p = await fixture(); const s = new Memory(); s.setItem(name, '{"x":2}'); s.setItem(previousKey, "old");
    s.failAt = s.writes + 2; await expect(apply(s, p, ["portfolio"])).rejects.toThrow("write");
    expect(s.getItem(name)).toBe('{"x":2}'); expect(s.getItem(previousKey)).toBe("old");
  });
  it("undoes only the import and keeps work done after it", async () => {
    const source = new Memory(); source.setItem(name, "[1]"); source.setItem("market-window:g3:1:a:scenarios:x", "[1]");
    const pack = await createPack(source, app, "mine", "", [...groups]); const target = new Memory();
    expect(await apply(target, pack, [])).toBe(2);
    target.setItem(name, "[1,2]"); target.setItem("market-window:g3:1:a:scenarios:y", "[3]");
    expect(await undo(target)).toEqual({ restored: 1, kept: 1 });
    expect([...target.data]).toEqual([[name, "[1,2]"], ["market-window:g3:1:a:scenarios:y", "[3]"]]);
  });
  it("moves FTO reviews between the web app and the desktop app", async () => {
    const review = 'g3c/fto/["base","row"]', web = "market-window:g3:1:c:" + review, native = "market-window:g3:1:c:native-records";
    const desktop = new Memory(); desktop.setItem(native, JSON.stringify({ [review]: [{ at: 1, by: "A" }] }));
    const view = deviceStore(desktop, true); const pack = await createPack(view, app, "mine", "", ["fto"]);
    expect(pack.records.map(r => [r.name, r.value])).toEqual([[web, '[{"at":1,"by":"A"}]']]);
    const browser = new Memory(); browser.setItem(web, '[{"by":"A","at":1}]'); expect(await apply(browser, pack, ["fto"])).toBe(0);
    const empty = new Memory(); const other = deviceStore(empty, true);
    expect(await apply(other, pack, [])).toBe(1); expect(JSON.parse(empty.getItem(native)!)).toEqual({ [review]: [{ at: 1, by: "A" }] });
    await undo(other); expect(empty.getItem(native)).toBe("{}");
  });
});
