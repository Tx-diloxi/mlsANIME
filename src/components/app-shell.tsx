import { useEffect } from "react";
import { Outlet, useRouterState } from "@tanstack/react-router";
import { MobileHeader, MobileNav, Sidebar } from "@/components/sidebar";
import { CommandPalette } from "@/components/command-palette";
import { ResumeBar } from "@/components/resume-bar";
import { ThemeSync } from "@/components/theme-sync";
import { useLibraryStore } from "@/lib/anime/library-store";
import { useSettingsStore } from "@/lib/settings-store";

/** Coque d'app : barre latérale à gauche, contenu défilant à droite, barre de reprise flottante. */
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

  return (
    <div className="flex h-[100dvh] bg-bg text-fg">
      <ThemeSync />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Clé sur le chemin : chaque page apparaît en fondu ; /watch garde son lecteur quand seule la requête change. */}
          <main key={pathname} className="page-in min-w-0 pb-28">
            <Outlet />
          </main>
        </div>
        <MobileNav />
      </div>
      <ResumeBar />
      <CommandPalette />
    </div>
  );
}
