import { useEffect, useRef, type RefObject } from "react";
import { useSettingsStore } from "@/lib/settings-store";
import { useHydrated } from "@/lib/use-hydrated";

/** Sous-ensemble des options de liquidGL (https://github.com/naughtyduk/liquidGL) qu'on utilise. */
export type LiquidOptions = {
  resolution?: number;
  refraction?: number;
  bevelDepth?: number;
  bevelWidth?: number;
  frost?: number;
  aberration?: number;
  shadow?: boolean;
  specular?: boolean;
  magnify?: number;
  tint?: string | null;
  tilt?: boolean;
  tiltFactor?: number;
  tiltEase?: number;
  helper?: boolean;
  draggable?: boolean;
  interaction?: "fluid";
  interactionStrength?: number;
  interactionRadius?: number;
  interactionViscosity?: number;
  /** Rappels de la lentille (glissement) : lus à chaque appel, jamais sérialisés. */
  on?: Record<string, (...args: never[]) => void>;
};

/** Lentille liquidGL : ce que la démo « menu bar » utilise pour déposer l'élément après un glissement. */
export type LensHandle = { clearDrag?: () => void };

type Lens = { destroy: () => void };
type LiquidGLFn = (options: Record<string, unknown>) => Lens | Lens[] | undefined;

declare global {
  interface Window {
    liquidGL?: LiquidGLFn;
    __liquidGLRenderer__?: { captureSnapshot?: () => unknown };
  }
}

let loading: Promise<LiquidGLFn | null> | null = null;

/** Charge liquidGL une seule fois, à la demande : le script pèse 300 Ko et n'a aucun intérêt côté serveur. */
function loadLiquidGL(): Promise<LiquidGLFn | null> {
  if (window.liquidGL) return Promise.resolve(window.liquidGL);
  loading ??= new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "/vendor/liquidGL.js";
    script.async = true;
    script.onload = () => resolve(window.liquidGL ?? null);
    script.onerror = () => resolve(null);
    document.head.append(script);
  });
  return loading;
}

let counter = 0;

/**
 * Transforme l'élément en verre liquide réfractant (WebGPU, WebGL, puis backdrop-filter en repli).
 * L'élément doit être `fixed` ou `sticky`. Tant que la lib n'est pas prête, ou si l'utilisateur
 * préfère moins de transparence, c'est le verre CSS (`.glass`) qui s'affiche.
 */
export function useLiquidGlass(
  ref: RefObject<HTMLElement | null>,
  options: LiquidOptions = {},
  active = true,
  /** Change quand le contenu derrière le verre change : l'instantané est alors repris. */
  refreshKey = "",
) {
  const enabled = useSettingsStore((s) => s.liquidGlass);
  const hydrated = useHydrated();
  const { on, ...plain } = options;
  const key = JSON.stringify(plain);
  const callbacks = useRef(on);
  callbacks.current = on;

  useEffect(() => {
    const el = ref.current;
    if (!enabled || !hydrated || !active || !el) return;
    if (window.matchMedia("(prefers-reduced-transparency: reduce)").matches) return;
    let lens: Lens | Lens[] | undefined;
    let cancelled = false;
    // liquidGL met `pointer-events: none` sur l'élément : sans ce rétablissement, rien n'est cliquable.
    const keepClickable = new MutationObserver(() => {
      if (el.style.pointerEvents !== "auto") el.style.pointerEvents = "auto";
    });
    const id = `lgl-${++counter}`;
    // Attendre que les images et la mise en page soient posées avant la capture.
    const timer = window.setTimeout(() => {
      void loadLiquidGL().then((liquidGL) => {
        if (cancelled || !liquidGL || !el.isConnected) return;
        el.dataset.liquid = id;
        try {
          lens = liquidGL({
            target: `[data-liquid="${id}"]`,
            snapshot: "body",
            resolution: 1.5,
            refraction: 0.015,
            bevelDepth: 0.07,
            bevelWidth: 0.14,
            frost: 2,
            shadow: true,
            specular: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
            reveal: "none",
            ...JSON.parse(key),
            on: {
              dragstart: (...args: unknown[]) =>
                (callbacks.current?.dragstart as ((...a: unknown[]) => void) | undefined)?.(
                  ...args,
                ),
              drag: (...args: unknown[]) =>
                (callbacks.current?.drag as ((...a: unknown[]) => void) | undefined)?.(...args),
              dragend: (...args: unknown[]) =>
                (callbacks.current?.dragend as ((...a: unknown[]) => void) | undefined)?.(...args),
            },
          });
          el.style.pointerEvents = "auto";
          keepClickable.observe(el, { attributes: true, attributeFilter: ["style"] });
        } catch {
          lens = undefined;
        }
      });
    }, 600);
    return () => {
      cancelled = true;
      keepClickable.disconnect();
      window.clearTimeout(timer);
      for (const l of [lens].flat()) {
        try {
          if (typeof l?.destroy === "function") l.destroy();
        } catch {
          // Le nettoyage ne doit jamais faire tomber la page.
        }
      }
      delete el.dataset.liquid;
    };
  }, [ref, enabled, hydrated, active, key]);

  // Nouvelle page : la lentille reste en place (pas de disparition), on reprend seulement la capture
  // du fond une fois le contenu posé, comme le fait la démo officielle.
  useEffect(() => {
    if (!enabled || !active || !refreshKey) return;
    const timer = window.setTimeout(() => {
      void window.__liquidGLRenderer__?.captureSnapshot?.();
    }, 700);
    return () => window.clearTimeout(timer);
  }, [enabled, active, refreshKey]);
}
