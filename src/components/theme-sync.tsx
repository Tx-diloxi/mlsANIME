import { useEffect } from "react";
import { resolveTheme, useSettingsStore } from "@/lib/settings-store";

const THEME_COLORS = { dark: "#0a0a0d", light: "#f4f4f7" } as const;

/** Applique le thème choisi, suit l'appareil en mode « Auto » et met à jour la couleur de la barre du système. */
export function ThemeSync() {
  const theme = useSettingsStore((s) => s.theme);

  useEffect(() => {
    const apply = () => {
      const resolved = resolveTheme(theme);
      document.documentElement.dataset.theme = resolved;
      document.documentElement.style.colorScheme = resolved;
      document
        .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
        .forEach((meta) => meta.setAttribute("content", THEME_COLORS[resolved]));
    };
    apply();
    if (theme !== "system") return;
    const query = window.matchMedia("(prefers-color-scheme: light)");
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [theme]);

  return null;
}
