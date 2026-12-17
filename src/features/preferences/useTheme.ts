import { useEffect, useState } from "react";
import { usePreferencesStore } from "./preferencesStore";
import { resolveTheme, type ResolvedTheme } from "./theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";

export function useResolvedTheme(): ResolvedTheme {
  const preference = usePreferencesStore((state) => state.themePreference);
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia(DARK_QUERY).matches,
  );

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);

    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return resolveTheme(preference, systemDark);
}

/**
 * Applies the resolved theme to the document root and keeps the browser
 * chrome (address bar / theme-color) in sync. The boot script in index.html
 * applies the same preference before first paint to avoid a flash.
 */
export function useApplyTheme(): void {
  const preference = usePreferencesStore((state) => state.themePreference);

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);

    const apply = () => {
      const theme = resolveTheme(preference, media.matches);
      const root = document.documentElement;

      root.dataset.theme = theme;
      root.style.colorScheme = theme;

      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", theme === "dark" ? "#0d0d0d" : "#ffffff");
    };

    apply();

    if (preference !== "system") return;

    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [preference]);
}
