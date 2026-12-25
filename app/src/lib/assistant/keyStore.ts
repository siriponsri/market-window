// BYOK key (LIVE-5). The OpenRouter key lives in the memory of this tab only and is never
// written to browser storage or logged. Earlier versions could save it on the device, so
// the app deletes that copy at start.

const OLD_STORAGE_KEY = "mw-openrouter-key";

let memoryKey: string | null = null;

/** The key currently held in memory, or null. */
export function getKey(): string | null {
  return memoryKey;
}

/** Hold the key in memory for this tab. */
export function setKey(key: string): void {
  memoryKey = key.trim() || null;
}

/** Clear the key from memory. */
export function forgetKey(): void {
  memoryKey = null;
}

/** Delete a key saved by an earlier version. */
export function deleteSavedKey(): void {
  try {
    localStorage.removeItem(OLD_STORAGE_KEY);
  } catch {
    // Without storage there is no saved copy.
  }
}
