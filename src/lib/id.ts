/**
 * Stable identifiers for canvas documents and objects. Uses the platform
 * UUID generator when available and falls back to a random, time-ordered id.
 */
export function createId(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }

  return `id_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}
