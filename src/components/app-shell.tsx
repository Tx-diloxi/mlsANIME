import { useEffect, useRef } from "react";
import { Outlet, useRouterState } from "@tanstack/react-router";
import { MobileHeader, MobileNav, Sidebar } from "@/components/sidebar";
import { CommandPalette } from "@/components/command-palette";
import { ResumeBar } from "@/components/resume-bar";
import { ThemeSync } from "@/components/theme-sync";
import { useLibraryStore } from "@/lib/anime/library-store";
import { useSettingsStore } from "@/lib/settings-store";
import { useOverscroll } from "@/lib/use-overscroll";

/**
 * Coque d'app : barre latérale en verre flottante, contenu qui défile avec la page
 * (liquidGL suit le défilement de la fenêtre), barre de reprise flottante.
 */
export function AppShell() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    void useLibraryStore.persist.rehydrate();
    void useSettingsStore.persist.rehydrate();
    // Hors ligne : seulement en production, pour ne pas figer les fichiers du serveur de développement.
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  // Le plein écran (lecteur, vidéo) est en `fixed` : une transformation sur son parent le casserait.
  const main = useRef<HTMLElement>(null);
  useOverscroll(main, pathname !== "/read" && pathname !== "/watch");

  // Chaque page repart du haut ; /watch garde sa position quand seule la requête change.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="relative min-h-[100dvh] bg-bg text-fg">
      <ThemeSync />
      <Sidebar />
      <div className="relative z-[1] flex min-h-[100dvh] min-w-0 flex-col md:pl-[var(--sidebar-w)]">
        <MobileHeader />
        {/* Clé sur le chemin : chaque page apparaît en fondu. */}
        <main ref={main} key={pathname} className="page-in page-view min-w-0 flex-1 pb-32 md:pt-4">
          <Outlet />
        </main>
      </div>
      <MobileNav />
      <ResumeBar />
      <CommandPalette />
    </div>
  );
}
