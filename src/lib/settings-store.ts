import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "system" | "dark" | "light";

type SettingsState = {
  theme: Theme;
  /** Fait défiler automatiquement les cartes « À découvrir ». */
  heroAutoplay: boolean;
  /** Saute le générique tout seul au début d'une vidéo directe (les lecteurs intégrés ne le permettent pas). */
  autoSkipIntro: boolean;
  /** Lecteur de scans : défilement vertical ou une planche à la fois. */
  scanMode: "scroll" | "pages";
  /** Verre liquide (liquidGL, WebGL) sur la barre latérale et les barres flottantes ; sinon verre CSS. */
  liquidGlass: boolean;
  setLiquidGlass: (value: boolean) => void;
  setScanMode: (mode: "scroll" | "pages") => void;
  setAutoSkipIntro: (value: boolean) => void;
  setTheme: (theme: Theme) => void;
  setHeroAutoplay: (value: boolean) => void;
};

/** Durée d'un générique : le bouton avance d'autant. */
export const INTRO_SECONDS = 85;

export const SETTINGS_KEY = "mlsanime.settings.v1";

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: "system",
      heroAutoplay: true,
      autoSkipIntro: false,
      scanMode: "scroll",
      liquidGlass: true,
      setLiquidGlass: (liquidGlass) => set({ liquidGlass }),
      setScanMode: (scanMode) => set({ scanMode }),
      setAutoSkipIntro: (autoSkipIntro) => set({ autoSkipIntro }),
      setTheme: (theme) => set({ theme }),
      setHeroAutoplay: (heroAutoplay) => set({ heroAutoplay }),
    }),
    { name: SETTINGS_KEY, skipHydration: true },
  ),
);

/** Thème réellement affiché : « système » suit le réglage de l'appareil. */
export function resolveTheme(theme: Theme): "dark" | "light" {
  if (theme !== "system") return theme;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

/**
 * Appliqué avant le premier rendu (script dans <head>) pour éviter un flash au mauvais thème.
 * Doit rester autonome : il est sérialisé tel quel dans la page.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var t="system";var raw=localStorage.getItem(${JSON.stringify(SETTINGS_KEY)});if(raw){var s=JSON.parse(raw);if(s&&s.state&&s.state.theme)t=s.state.theme}var d=t==="system"?(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):t;document.documentElement.dataset.theme=d;document.documentElement.style.colorScheme=d}catch(e){}})()`;
