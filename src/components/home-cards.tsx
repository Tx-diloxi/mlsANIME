import { useMemo } from "react";
import { Play } from "lucide-react";
import { ResumeLink } from "@/components/resume-link";
import { Button } from "@/components/ui/button";
import { useLibraryStore } from "@/lib/anime/library-store";
import { weekRecap } from "@/lib/anime/progress";
import type { ResumeItem } from "@/lib/anime/resume";
import { plural } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";

/** Grande carte de reprise : le dernier épisode ou chapitre commencé, prêt à être relancé. */
export function ResumeCard({ item }: { item: ResumeItem }) {
  return (
    <section className="px-[var(--gutter)]" aria-label="Reprendre">
      <div className="flex items-center gap-3 rounded-[28px] bg-surface p-3 shadow-[var(--shadow-border)] sm:gap-4 md:gap-6 md:p-4">
        <img
          src={item.image}
          alt=""
          referrerPolicy="no-referrer"
          className="h-20 w-14 shrink-0 rounded-2xl bg-elevated object-cover sm:aspect-video sm:h-20 sm:w-auto md:h-24"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-accent">Dernière lecture</p>
          <p className="truncate text-[20px] font-semibold">{item.title}</p>
          <p className="truncate text-[14px] text-muted">{item.meta}</p>
          {item.ratio > 0 ? (
            <div className="mt-2 h-[5px] max-w-xs overflow-hidden rounded-full bg-fill-hover">
              <div className="h-full bg-accent" style={{ width: `${item.ratio * 100}%` }} />
            </div>
          ) : null}
        </div>
        <Button asChild className="shrink-0">
          <ResumeLink item={item}>
            <Play className="size-4 fill-current" />
            {item.kind === "scan" ? "Lire" : "Reprendre"}
          </ResumeLink>
        </Button>
      </div>
    </section>
  );
}

/** Récap des sept derniers jours, à plat : un chiffre et deux faits. */
export function RecapCard() {
  const progress = useLibraryStore((s) => s.progress);
  const reading = useLibraryStore((s) => s.reading);
  const hydrated = useHydrated();
  const recap = useMemo(() => weekRecap(progress, reading), [progress, reading]);
  if (!hydrated || recap.episodes + recap.chapters === 0) return null;
  const parts = [
    recap.episodes ? plural(recap.episodes, "épisode") : "",
    recap.chapters ? plural(recap.chapters, "chapitre") : "",
  ].filter(Boolean);
  return (
    <section className="px-[var(--gutter)]" aria-label="Ta semaine">
      <div className="rounded-[28px] bg-surface p-6 md:p-8">
        <p className="text-[14px] text-muted">Ta semaine</p>
        <p className="mt-1 text-[28px] leading-tight font-medium tabular-nums md:text-[40px]">
          {parts.join(" et ")}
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
