import { imageUrl } from "@/lib/image-url";
import { useMemo, useRef } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { useLiquidGlass } from "@/components/liquid-glass";
import { useLibraryStore } from "@/lib/anime/library-store";
import { resumeItems, resumeTarget } from "@/lib/anime/resume";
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
  const ref = useRef<HTMLAnchorElement>(null);
  const visible = hydrated && Boolean(last) && pathname !== "/watch" && pathname !== "/";
  useLiquidGlass(
    ref,
    { tint: "rgba(24, 24, 30, 0.3)", frost: 2, bevelDepth: 0.06, resolution: 1.5 },
    visible,
    pathname,
  );

  if (!visible || !last) return null;

  return (
    <Link
      {...resumeTarget(last)}
      ref={ref}
      data-chrome
      className="glass fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-[560px] items-center gap-3 overflow-hidden rounded-full p-2 transition-transform duration-[var(--motion-quick)] active:scale-[0.98] max-md:hidden md:right-4 md:left-[calc(var(--sidebar-w)+16px)]"
    >
      <img
        src={imageUrl(last.image)}
        alt=""
        referrerPolicy="no-referrer"
        className="size-11 shrink-0 rounded-full bg-elevated object-cover"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium">{last.title}</span>
        <span className="block truncate text-[14px] text-muted">{last.meta}</span>
      </span>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-fg text-bg">
        <Play className="ml-0.5 size-5 fill-current" />
      </span>
      <span className="absolute inset-x-6 bottom-1 h-[3px] overflow-hidden rounded-full bg-fill">
        <span className="block h-full bg-accent" style={{ width: `${last.ratio * 100}%` }} />
      </span>
    </Link>
  );
}
