// BYOK key storage (LIVE-5). The OpenRouter key lives in memory for this tab only.
// It is written to localStorage under one key only when the reader explicitly ticks
// "Remember on this device". Every storage call is guarded because storage can throw
// (private windows, blocked site data). The key is never logged.

export const KEY_STORAGE_KEY = "mw-openrouter-key";

let memoryKey: string | null = null;
let memoryRemember = false;

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function normalise(key: string): string {
  return key.trim();
}

/** The key currently held in memory, or null. */
export function getKey(): string | null {
  return memoryKey;
}

/** True when the key was explicitly saved to this device. */
export function isRemembered(): boolean {
  return memoryRemember;
}

/**
 * Read a remembered key from storage into memory. Returns the stored key or null.
 * Called once when the panel mounts.
 */
export function loadStoredKey(): string | null {
  const store = storage();
  if (!store) return null;
  try {
    const stored = store.getItem(KEY_STORAGE_KEY);
    const key = stored ? normalise(stored) : "";
    if (!key) return null;
    memoryKey = key;
    memoryRemember = true;
    return key;
  } catch {
    return null;
  }
}

/**
 * Hold the key in memory. When `remember` is true it is also written to localStorage
 * under KEY_STORAGE_KEY; when false any previously saved copy is removed.
 */
export function setKey(key: string, remember = false): void {
  const next = normalise(key);
  memoryKey = next || null;
  memoryRemember = Boolean(remember) && Boolean(next);
  const store = storage();
  if (!store) return;
  try {
    if (memoryRemember) store.setItem(KEY_STORAGE_KEY, next);
    else store.removeItem(KEY_STORAGE_KEY);
  } catch {
    // Storage is optional; the in-memory key still works for this tab.
  }
}

/** Clear the key from memory and from localStorage. */
export function forgetKey(): void {
  memoryKey = null;
  memoryRemember = false;
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(KEY_STORAGE_KEY);
  } catch {
    // Nothing more can be cleared.
  }
}

/** Test helper: drop only the in-memory copy without touching storage. */
export function resetMemoryKeyForTests(): void {
  memoryKey = null;
  memoryRemember = false;
}
