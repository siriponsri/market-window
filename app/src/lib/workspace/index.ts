import { sha256 } from "../packReader.ts";

export const groups = ["fto", "portfolio", "scenarios", "preferences", "documents", "other"] as const;
export type Group = typeof groups[number];
export type Store = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;
export type RecordEntry = { name: string; group: Group; sha256: string; value: string };
export type Pack = { format: "market-window-workspace"; version: 1; createdAt: string; app: { packDigest: string; releaseId: string }; audience: string; note: string; records: RecordEntry[]; digest: string };
export const previousKey = "market-window:workspace:1:previous";
const prefixes = ["market-window:g3:1:", "market-window:papers:1:"];
const fto = prefixes[0] + "c:g3c/fto/", native = prefixes[0] + "c:native-records";
const included = (name: string) => prefixes.some(p => name.startsWith(p));
const allowed = (name: string) => name.length <= 512 && name.length > 0 && !/[\x00-\x1f\x7f-\x9f]/.test(name) && included(name);
export function groupOf(name: string): Group {
  if (name.startsWith(prefixes[1])) return "documents";
  if (name.startsWith(prefixes[0] + "a:imports")) return "portfolio";
  if (name.startsWith(prefixes[0] + "a:scenarios:")) return "scenarios";
  if (name.startsWith(prefixes[0] + "a:scout:")) return "preferences";
  if (name.startsWith(fto)) return "fto";
  return "other";
}
/** The desktop app keeps all FTO reviews in one record. This shows them one by one, as the web app stores them. */
export function deviceStore(storage: Store, desktop: boolean): Store {
  if (!desktop) return storage;
  const lane = prefixes[0] + "c:";
  const read = (): Record<string, unknown> => {
    const value: unknown = JSON.parse(storage.getItem(native) ?? "{}");
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  };
  const names = () => {
    const plain = Array.from({ length: storage.length }, (_, i) => storage.key(i))
      .filter((name): name is string => name !== null && name !== native && !name.startsWith(fto));
    return [...plain, ...Object.keys(read()).map(name => lane + name)];
  };
  return {
    get length() { return names().length; },
    key: index => names()[index] ?? null,
    getItem(name) {
      if (!name.startsWith(fto)) return storage.getItem(name);
      const records = read(), key = name.slice(lane.length);
      return Object.hasOwn(records, key) ? JSON.stringify(records[key]) : null;
    },
    setItem(name, value) {
      if (!name.startsWith(fto)) return storage.setItem(name, value);
      storage.setItem(native, JSON.stringify({ ...read(), [name.slice(lane.length)]: JSON.parse(value) }));
    },
    removeItem(name) {
      if (!name.startsWith(fto)) return storage.removeItem(name);
      const records = read(); delete records[name.slice(lane.length)];
      storage.setItem(native, JSON.stringify(records));
    },
  };
}
export function entries(store: Store): [string, string][] {
  const result: [string, string][] = [];
  for (let i = 0; i < store.length; i++) { const name = store.key(i); if (name && included(name)) { const value = store.getItem(name); if (value !== null) result.push([name, value]); } }
  return result.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(value);
}
/** The two engines write the same record with its fields in a different order, so records are compared by content. */
const content = (value: string) => canonical(JSON.parse(value));
const same = (a: string, b: string) => { if (a === b) return true; try { return content(a) === content(b); } catch { return false; } };
const hash = (value: string) => sha256(new TextEncoder().encode(value));
export async function createPack(store: Store, app: Pack["app"], audience: string, note: string, selected: Group[]): Promise<Pack> {
  const chosen = entries(store).filter(([name]) => selected.includes(groupOf(name)));
  if (chosen.length > 5000) throw Error("records");
  for (const [name, value] of chosen) { if (!allowed(name)) throw Error("name"); try { JSON.parse(value); } catch { throw Error("value"); } }
  const records = await Promise.all(chosen.map(async ([name, value]) => ({ name, group: groupOf(name), sha256: await hash(value), value })));
  const body = { format: "market-window-workspace" as const, version: 1 as const, createdAt: new Date().toISOString(), app, audience, note, records };
  const pack = { ...body, digest: await hash(canonical(body)) };
  if (new TextEncoder().encode(JSON.stringify(pack)).length > 10_000_000) throw Error("size");
  return pack;
}
export async function readPack(text: string): Promise<Pack> {
  if (new TextEncoder().encode(text).length > 10_000_000) throw Error("size");
  let p: Pack; try { p = JSON.parse(text); } catch { throw Error("json"); }
  if (!p || p.format !== "market-window-workspace") throw Error("format");
  if (p.version !== 1) throw Error("version");
  if (!Array.isArray(p.records) || p.records.length > 5000) throw Error("records");
  if (!p.app || typeof p.app.packDigest !== "string" || typeof p.app.releaseId !== "string" || typeof p.createdAt !== "string" || !Number.isFinite(Date.parse(p.createdAt)) || typeof p.audience !== "string" || typeof p.note !== "string" || p.note.length > 2000 || typeof p.digest !== "string") throw Error("format");
  const seen = new Set<string>();
  for (const r of p.records) {
    if (!r || typeof r.name !== "string" || !allowed(r.name)) throw Error("name");
    if (seen.has(r.name)) throw Error("duplicate"); seen.add(r.name);
    if (r.group !== groupOf(r.name) || typeof r.value !== "string") throw Error("record");
    try { content(r.value); } catch { throw Error("value"); }
    if (r.sha256 !== await hash(r.value)) throw Error("hash");
  }
  const { digest, ...body } = p;
  if (digest !== await hash(canonical(body))) throw Error("digest");
  return p;
}
export function preview(store: Store, pack: Pack) {
  return groups.map(group => ({ group, ...pack.records.filter(r => r.group === group).reduce((counts, r) => { const old = store.getItem(r.name); counts[old === null ? "new" : same(old, r.value) ? "same" : "different"]++; return counts; }, { new: 0, same: 0, different: 0 }) }));
}
type Change = { name: string; before: string | null; after: string };
function put(store: Store, name: string, value: string | null) { if (value === null) store.removeItem(name); else store.setItem(name, value); }
export async function apply(store: Store, pack: Pack, replace: Group[]): Promise<number> {
  const planned = pack.records.filter(r => { const old = store.getItem(r.name); return old === null || (!same(old, r.value) && replace.includes(r.group)); });
  const changes: Change[] = await Promise.all(planned.map(async r => ({ name: r.name, before: store.getItem(r.name), after: await hash(content(r.value)) })));
  const oldPrevious = store.getItem(previousKey);
  try {
    store.setItem(previousKey, JSON.stringify(changes));
    for (const r of planned) store.setItem(r.name, r.value);
    return planned.length;
  } catch (error) {
    try { for (const c of changes) if (store.getItem(c.name) !== c.before) put(store, c.name, c.before); put(store, previousKey, oldPrevious); } catch { throw Error("rollback"); }
    throw error;
  }
}
const isChange = (c: unknown): c is Change => { const v = c as Change; return !!v && typeof v.name === "string" && allowed(v.name) && typeof v.after === "string" && (v.before === null || typeof v.before === "string"); };
/** Puts back only what the import wrote. A record the reader changed after the import is kept as it is now. */
export async function undo(store: Store): Promise<{ restored: number; kept: number }> {
  const raw = store.getItem(previousKey); if (raw === null) throw Error("undo");
  const changes: unknown = JSON.parse(raw);
  if (!Array.isArray(changes) || !changes.every(isChange)) throw Error("undo");
  const back: { name: string; before: string | null; now: string | null }[] = [];
  for (const c of changes) { const now = store.getItem(c.name); if (now !== null && await hash(content(now)) === c.after) back.push({ name: c.name, before: c.before, now }); }
  try { for (const c of back) put(store, c.name, c.before); store.removeItem(previousKey); }
  catch (error) { try { for (const c of back) if (store.getItem(c.name) !== c.now) put(store, c.name, c.now); } catch { throw Error("rollback"); } throw error; }
  return { restored: back.length, kept: changes.length - back.length };
}
