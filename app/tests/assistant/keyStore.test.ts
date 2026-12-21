import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  KEY_STORAGE_KEY,
  forgetKey,
  getKey,
  isRemembered,
  loadStoredKey,
  resetMemoryKeyForTests,
  setKey,
} from "../../src/lib/assistant/keyStore.ts";

function makeStorage(options: { throwOn?: "get" | "set" | "remove" } = {}) {
  const map = new Map<string, string>();
  return {
    map,
    storage: {
      get length() {
        return map.size;
      },
      clear: () => map.clear(),
      key: (index: number) => [...map.keys()][index] ?? null,
      getItem: (key: string) => {
        if (options.throwOn === "get") throw new Error("blocked");
        return map.has(key) ? (map.get(key) as string) : null;
      },
      setItem: (key: string, value: string) => {
        if (options.throwOn === "set") throw new Error("blocked");
        map.set(key, String(value));
      },
      removeItem: (key: string) => {
        if (options.throwOn === "remove") throw new Error("blocked");
        map.delete(key);
      },
    } as Storage,
  };
}

let active = makeStorage();

beforeEach(() => {
  active = makeStorage();
  Object.defineProperty(globalThis, "localStorage", { value: active.storage, configurable: true, writable: true });
  resetMemoryKeyForTests();
});

afterEach(() => {
  resetMemoryKeyForTests();
});

describe("keyStore", () => {
  it("holds the key in memory only by default and does not persist it", () => {
    setKey("sk-or-test-key");
    expect(getKey()).toBe("sk-or-test-key");
    expect(isRemembered()).toBe(false);
    expect(active.map.size).toBe(0);
    expect(active.storage.getItem(KEY_STORAGE_KEY)).toBeNull();
  });

  it("stores the key under one key only when remember is opted in", () => {
    setKey("  sk-or-remembered  ", true);
    expect(getKey()).toBe("sk-or-remembered");
    expect(isRemembered()).toBe(true);
    expect(active.map.size).toBe(1);
    expect(active.storage.getItem(KEY_STORAGE_KEY)).toBe("sk-or-remembered");
  });

  it("removes a stored key when remember is turned off again", () => {
    setKey("sk-or-remembered", true);
    setKey("sk-or-remembered", false);
    expect(getKey()).toBe("sk-or-remembered");
    expect(isRemembered()).toBe(false);
    expect(active.map.size).toBe(0);
  });

  it("forget clears both memory and storage", () => {
    setKey("sk-or-remembered", true);
    forgetKey();
    expect(getKey()).toBeNull();
    expect(isRemembered()).toBe(false);
    expect(active.map.size).toBe(0);
    expect(loadStoredKey()).toBeNull();
  });

  it("loads a stored key into memory when the panel mounts", () => {
    active.storage.setItem(KEY_STORAGE_KEY, "sk-or-from-storage");
    expect(loadStoredKey()).toBe("sk-or-from-storage");
    expect(getKey()).toBe("sk-or-from-storage");
    expect(isRemembered()).toBe(true);
  });

  it("never touches storage when setKey is called without remember", () => {
    active.storage.setItem(KEY_STORAGE_KEY, "sk-or-old");
    setKey("sk-or-new", false);
    expect(active.storage.getItem(KEY_STORAGE_KEY)).toBeNull();
    expect(getKey()).toBe("sk-or-new");
  });

  it("survives storage that throws on every call", () => {
    active = makeStorage({ throwOn: "get" });
    Object.defineProperty(globalThis, "localStorage", { value: active.storage, configurable: true, writable: true });
    expect(loadStoredKey()).toBeNull();

    active = makeStorage({ throwOn: "set" });
    Object.defineProperty(globalThis, "localStorage", { value: active.storage, configurable: true, writable: true });
    expect(() => setKey("sk-or-key", true)).not.toThrow();
    expect(getKey()).toBe("sk-or-key");

    active = makeStorage({ throwOn: "remove" });
    Object.defineProperty(globalThis, "localStorage", { value: active.storage, configurable: true, writable: true });
    expect(() => forgetKey()).not.toThrow();
    expect(getKey()).toBeNull();
  });
});
