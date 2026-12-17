import type { StateStorage } from "zustand/middleware";

/**
 * localStorage, but writes are coalesced. Canvas drags can emit many updates
 * per second; the in-memory store stays authoritative while storage catches up.
 */
export function createDebouncedStorage(delay = 250): StateStorage {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const pending = new Map<string, string>();

  const flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }

    if (typeof localStorage === "undefined") {
      pending.clear();
      return;
    }

    for (const [name, value] of pending) {
      localStorage.setItem(name, value);
    }

    pending.clear();
  };

  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, delay);
  };

  if (typeof window !== "undefined") {
    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
  }

  return {
    getItem: (name) => {
      if (typeof localStorage === "undefined") return null;
      return localStorage.getItem(name);
    },

    setItem: (name, value) => {
      pending.set(name, value);
      schedule();
    },

    removeItem: (name) => {
      pending.delete(name);
      schedule();

      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(name);
      }
    },
  };
}

export const debouncedStorage = createDebouncedStorage();
