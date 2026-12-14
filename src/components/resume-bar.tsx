import { useMemo } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { continueWatching, useLibraryStore } from "@/lib/anime/library-store";
import { useHydrated } from "@/lib/use-hydrated";

/**
 * Barre flottante façon lecteur d'Apple Musique : le dernier épisode commencé, sa progression
 * et un bouton pour reprendre. Masquée sur la lecture, sur l'accueil (qui a sa propre carte) et tant qu'il n'y a rien à reprendre.
 */
export function ResumeBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const progress = useLibraryStore((s) => s.progress);
  const hydrated = useHydrated();
  const last = useMemo(() => continueWatching(progress)[0], [progress]);

  if (!hydrated || !last || pathname === "/watch" || pathname === "/") return null;
  const ratio = last.duration > 0 ? Math.min(1, last.time / last.duration) : 0;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4 max-md:bottom-[calc(72px+env(safe-area-inset-bottom))] md:left-[var(--sidebar-w)]">
      <Link
        to="/watch"
        search={{ id: last.episodeId, lang: last.lang }}
        className="glass pointer-events-auto relative flex w-full max-w-[560px] items-center gap-3 overflow-hidden rounded-2xl border border-border p-2 pr-4 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.5)] transition-transform duration-[var(--motion-quick)] active:scale-[0.98]"
      >
        <img
          src={last.image}
          alt=""
          referrerPolicy="no-referrer"
          className="size-11 shrink-0 rounded-lg bg-elevated object-cover"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold">{last.animeTitle}</span>
          <span className="block truncate text-[14px] text-muted">
            Épisode {last.label} · {last.lang === "dub" ? "VF" : "VOSTFR"}
          </span>
        </span>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-fg text-bg">
          <Play className="ml-0.5 size-5 fill-current" />
        </span>
        <span className="absolute inset-x-0 bottom-0 h-0.5 bg-fill">
          <span className="block h-full bg-accent" style={{ width: `${ratio * 100}%` }} />
        </span>
      </Link>
    </div>
  );
}
