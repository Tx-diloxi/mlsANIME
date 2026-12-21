import { ProgressBar } from "@/components/ui/progress-bar";
import { imageUrl } from "@/lib/image-url";
import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { Lampion } from "@/components/lampion";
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
      <div className="flex items-center gap-3 card p-3 sm:gap-4 md:gap-6 md:p-4">
        <img
          src={imageUrl(item.image)}
          alt=""
          referrerPolicy="no-referrer"
          className="h-20 w-14 shrink-0 rounded-sm bg-elevated object-cover sm:aspect-video sm:h-20 sm:w-auto md:h-24"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-accent">Dernière lecture</p>
          <p className="truncate text-[20px] font-medium">{item.title}</p>
          <p className="truncate text-[14px] text-muted">{item.meta}</p>
          {item.ratio > 0 ? (
            <ProgressBar ratio={item.ratio} className="mt-2 h-1 max-w-xs rounded-full" />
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
      <div className="card p-6 md:p-8">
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

/** Accueil sans rien à reprendre : Lampion salue, debout sur son sol vermillon. */
export function ResumeEmpty() {
  return (
    <section className="px-[var(--gutter)]" aria-label="Reprendre">
      <div className="relative isolate overflow-hidden rounded-panel bg-elevated max-md:rounded-card">
        <div
          aria-hidden="true"
          className="absolute top-1/2 right-[6%] -z-10 size-[min(70vw,520px)] -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,180,59,0.45),rgba(255,180,59,0))]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-[34%] bg-brand [clip-path:polygon(0_40%,100%_0,100%_100%,0_100%)]"
        />
        <div className="flex flex-col gap-6 px-6 pt-8 pb-28 md:flex-row md:items-center md:justify-between md:px-12 md:py-10 md:pb-16">
          <div className="max-w-md">
            <h2 className="section-title md:text-[clamp(2rem,3.4vw,3.5rem)]">
              Rien à reprendre pour le moment
            </h2>
            <p className="mt-3 text-[17px] text-muted">
              Ouvre un anime pour le suivre : ta progression et ce que tu reprends apparaissent ici.
            </p>
            <Link
              to="/search"
              search={{ q: "" }}
              className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-accent px-6 text-[16px] font-semibold text-accent-fg transition-transform active:scale-[0.97]"
            >
              <Play className="size-4 fill-current" />
              Parcourir le catalogue
            </Link>
          </div>
          <Lampion
            pose="wave"
            label="Lampion, une lanterne de papier orange, salue de la main"
            className="mx-auto h-[220px] w-auto overflow-visible md:mx-0 md:mr-[6%] md:h-[300px]"
          />
        </div>
      </div>
    </section>
  );
}
