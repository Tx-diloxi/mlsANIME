import { useEffect } from "react";
import { useReleaseNotifications } from "@/lib/release-notifications";
import { Outlet, useRouterState } from "@tanstack/react-router";
import { DesktopChrome, MobileHeader, MobileNav } from "@/components/sidebar";
import { CommandPalette } from "@/components/command-palette";
import { HealthBanner } from "@/components/health-banner";
import { ResumeBar } from "@/components/resume-bar";
import { LampionDefs } from "@/components/lampion";
import { ThemeSync } from "@/components/theme-sync";
import { useLibraryStore } from "@/lib/anime/library-store";
import { useSettingsStore } from "@/lib/settings-store";

/**
 * Coque d'app : barre latérale flottante, contenu qui défile avec la page,
 * barre de reprise flottante.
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

  useReleaseNotifications();

  // Chaque page repart du haut ; /watch garde sa position quand seule la requête change.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="relative min-h-[100dvh] bg-bg text-fg">
      <LampionDefs />
      <ThemeSync />
      <DesktopChrome />
      <div className="relative z-[1] flex min-h-[100dvh] min-w-0 flex-col">
        <MobileHeader />
        <HealthBanner />
        {/* Clé sur le chemin : chaque page apparaît en fondu. */}
        <main
          key={pathname}
          className="page-in page-view min-w-0 flex-1 pb-32 max-md:pb-[calc(var(--dock-h)+32px)] md:pt-[var(--chrome-h)] md:has-[[data-bleed]]:pt-0"
        >
          <Outlet />
        </main>
      </div>
      <MobileNav />
      <ResumeBar />
      <CommandPalette />
    </div>
  );
}
