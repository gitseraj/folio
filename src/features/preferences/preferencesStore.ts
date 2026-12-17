import { create } from "zustand";
import { persist } from "zustand/middleware";
import { resolveTheme, type ThemePreference } from "./theme";

interface PreferencesState {
  themePreference: ThemePreference;
  showGrid: boolean;
  voiceAutoSend: boolean;
  voiceReplies: boolean;
  setThemePreference: (preference: ThemePreference) => void;
  toggleTheme: () => void;
  setShowGrid: (showGrid: boolean) => void;
  setVoiceAutoSend: (enabled: boolean) => void;
  setVoiceReplies: (enabled: boolean) => void;
}

function systemPrefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set, get) => ({
      themePreference: "system",
      showGrid: true,
      voiceAutoSend: true,
      voiceReplies: false,

      setThemePreference: (themePreference) => set({ themePreference }),

      toggleTheme: () => {
        const current = resolveTheme(get().themePreference, systemPrefersDark());
        set({ themePreference: current === "dark" ? "light" : "dark" });
      },

      setShowGrid: (showGrid) => set({ showGrid }),

      setVoiceAutoSend: (voiceAutoSend) => set({ voiceAutoSend }),

      setVoiceReplies: (voiceReplies) => set({ voiceReplies }),
    }),
    {
      name: "folio.preferences",
      version: 1,
      partialize: (state) => ({
        themePreference: state.themePreference,
        showGrid: state.showGrid,
        voiceAutoSend: state.voiceAutoSend,
        voiceReplies: state.voiceReplies,
      }),
    },
  ),
);
