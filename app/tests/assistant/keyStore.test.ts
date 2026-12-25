import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteSavedKey, forgetKey, getKey, setKey } from "../../src/lib/assistant/keyStore.ts";

function stubStorage(blocked = false) {
  const map = new Map<string, string>();
  const guard = () => {
    if (blocked) throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => (guard(), map.get(key) ?? null),
    setItem: (key: string, value: string) => (guard(), void map.set(key, value)),
    removeItem: (key: string) => (guard(), void map.delete(key)),
  });
  return map;
}

afterEach(() => {
  forgetKey();
  vi.unstubAllGlobals();
});

describe("keyStore", () => {
  it("holds the trimmed key in memory and never writes it to storage", () => {
    const map = stubStorage();
    setKey("  sk-or-test-key  ");
    expect(getKey()).toBe("sk-or-test-key");
    expect(map.size).toBe(0);
    forgetKey();
    expect(getKey()).toBeNull();
  });

  it("deletes a key saved by an earlier version without using it", () => {
    const map = stubStorage();
    map.set("mw-openrouter-key", "sk-or-old");
    map.set("mw-lang", "th");
    deleteSavedKey();
    expect([...map.keys()]).toEqual(["mw-lang"]);
    expect(getKey()).toBeNull();
  });

  it("works when storage is blocked", () => {
    stubStorage(true);
    expect(() => deleteSavedKey()).not.toThrow();
    setKey("sk-or-key");
    expect(getKey()).toBe("sk-or-key");
  });
});
