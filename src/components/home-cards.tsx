import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLibraryStore, type WatchProgress } from "@/lib/anime/library-store";
import { weekRecap } from "@/lib/anime/progress";
import { plural } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";

/** Grande carte de reprise : le dernier épisode commencé, prêt à être relancé. */
export function ResumeCard({ entry }: { entry: WatchProgress }) {
  const ratio = entry.duration > 0 ? Math.min(1, entry.time / entry.duration) : 0;
  return (
    <section className="px-[var(--gutter)]" aria-label="Reprendre">
      <div className="flex items-center gap-4 rounded-2xl bg-surface p-3 md:gap-6 md:p-4">
        <img
          src={entry.image}
          alt=""
          referrerPolicy="no-referrer"
          className="aspect-video h-20 shrink-0 rounded-xl bg-elevated object-cover md:h-24"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-muted">Reprendre</p>
          <p className="truncate text-[17px] font-semibold">{entry.animeTitle}</p>
          <p className="truncate text-[14px] text-muted">
            Épisode {entry.label} · {entry.lang === "dub" ? "VF" : "VOSTFR"}
          </p>
          {ratio > 0 ? (
            <div className="mt-2 h-1 max-w-xs overflow-hidden rounded-full bg-fill-hover">
              <div className="h-full bg-accent" style={{ width: `${ratio * 100}%` }} />
            </div>
          ) : null}
        </div>
        <Button asChild className="shrink-0">
          <Link to="/watch" search={{ id: entry.episodeId, lang: entry.lang }}>
            <Play className="size-4 fill-current" />
            Lire
          </Link>
        </Button>
      </div>
    </section>
  );
}

/** Récap des sept derniers jours, à plat : un chiffre et deux faits. */
export function RecapCard() {
  const progress = useLibraryStore((s) => s.progress);
  const hydrated = useHydrated();
  const recap = useMemo(() => weekRecap(progress), [progress]);
  if (!hydrated || recap.episodes === 0) return null;
  return (
    <section className="px-[var(--gutter)]" aria-label="Ta semaine">
      <div className="rounded-2xl bg-surface p-6 md:p-8">
        <p className="text-[14px] text-muted">Ta semaine</p>
        <p className="mt-1 text-[40px] leading-tight font-semibold tabular-nums">
          {plural(recap.episodes, "épisode")}
        </p>
        <p className="mt-2 text-[17px] text-muted">
          sur {plural(recap.series, "série")}
          {recap.top && recap.top.count > 1
            ? `, dont ${recap.top.count} de ${recap.top.title}`
            : ""}
          .
        </p>
      </div>
    </section>
  );
}
