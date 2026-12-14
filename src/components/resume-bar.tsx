import { useMemo } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { ResumeLink } from "@/components/resume-link";
import { useLibraryStore } from "@/lib/anime/library-store";
import { resumeItems } from "@/lib/anime/resume";
import { useHydrated } from "@/lib/use-hydrated";

/**
 * Barre flottante façon lecteur d'Apple Musique : le dernier épisode commencé, sa progression
 * et un bouton pour reprendre. Masquée sur la lecture, sur l'accueil (qui a sa propre carte) et tant qu'il n'y a rien à reprendre.
 */
export function ResumeBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const progress = useLibraryStore((s) => s.progress);
  const hydrated = useHydrated();
  const reading = useLibraryStore((s) => s.reading);
  const last = useMemo(() => resumeItems(progress, reading)[0], [progress, reading]);

  if (!hydrated || !last || pathname === "/watch" || pathname === "/") return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4 max-md:bottom-[calc(72px+env(safe-area-inset-bottom))] md:left-[var(--sidebar-w)]">
      <ResumeLink
        item={last}
        className="glass pointer-events-auto relative flex w-full max-w-[560px] items-center gap-3 overflow-hidden rounded-2xl border border-border p-2 pr-4 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.5)] transition-transform duration-[var(--motion-quick)] active:scale-[0.98]"
      >
        <img
          src={last.image}
          alt=""
          referrerPolicy="no-referrer"
          className="size-11 shrink-0 rounded-lg bg-elevated object-cover"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold">{last.title}</span>
          <span className="block truncate text-[14px] text-muted">
            {last.meta}
          </span>
        </span>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-fg text-bg">
          <Play className="ml-0.5 size-5 fill-current" />
        </span>
        <span className="absolute inset-x-0 bottom-0 h-0.5 bg-fill">
          <span className="block h-full bg-accent" style={{ width: `${last.ratio * 100}%` }} />
        </span>
      </ResumeLink>
    </div>
  );
}
