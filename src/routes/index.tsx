import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AnimeCard } from "@/components/anime-card";
import { Hero } from "@/components/hero";
import { Rail } from "@/components/rail";
import { SectionRow } from "@/components/section-row";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { RecapCard, ResumeCard } from "@/components/home-cards";
import { fetchHome } from "@/lib/anime/functions";
import { useLibraryStore } from "@/lib/anime/library-store";
import { resumeItems } from "@/lib/anime/resume";
import { useTodayFollowed } from "@/lib/use-today";
import { useHydrated } from "@/lib/use-hydrated";
import type { AnimeCard as AnimeCardData } from "@/lib/anime/types";

export const Route = createFileRoute("/")({ component: Home });

const HERO_COUNT = 6;

function Home() {
  const home = useQuery({ queryKey: ["home"], queryFn: () => fetchHome() });
  const progress = useLibraryStore((s) => s.progress);
  const reading = useLibraryStore((s) => s.reading);
  const today = useTodayFollowed();
  const hydrated = useHydrated();
  const resume = useMemo(() => resumeItems(progress, reading).slice(0, 12), [progress, reading]);

  // Les cartes éditoriales n'acceptent que de vraies bannières : une affiche portrait y serait rognée.
  const featured = useMemo(() => {
    const seen = new Set<string>();
    const out: AnimeCardData[] = [];
    for (const section of home.data ?? []) {
      for (const item of section.items) {
        if (seen.has(item.slug) || !item.banner || item.banner === item.image) continue;
        seen.add(item.slug);
        out.push(item);
      }
    }
    return out.slice(0, HERO_COUNT);
  }, [home.data]);

  return (
    <div className="space-y-10 pt-8 max-md:pt-4">
      <h1 className="px-[var(--gutter)] text-[34px]">À découvrir</h1>

      {resume[0] ? (
        <ResumeCard item={resume[0]} />
      ) : hydrated ? (
        <p className="px-[var(--gutter)] text-[17px] text-muted">
          Ouvre un anime pour le suivre : ta progression et ce que tu reprends apparaissent ici.
        </p>
      ) : null}

      {featured.length ? (
        <Hero items={featured} />
      ) : home.isLoading ? (
        <div className="flex gap-[var(--rail-gap)] px-[var(--gutter)]">
          <Skeleton className="aspect-video w-full rounded-xl md:w-1/2" />
          <Skeleton className="hidden aspect-video w-1/2 rounded-xl md:block" />
        </div>
      ) : null}

      {today.length ? (
        <section className="space-y-2">
          <h2 className="px-[var(--gutter)] text-[20px] font-medium">Sort aujourd’hui</h2>
          <Rail label="Sort aujourd’hui">
            {today.map((item) => (
              <AnimeCard
                key={`${item.slug}-${item.time}-${item.lang}`}
                anime={{ slug: item.slug, title: item.title, image: item.image, banner: item.image }}
                caption={`${item.label} · ${item.time}`}
              />
            ))}
          </Rail>
        </section>
      ) : null}

      {resume.length > 1 ? (
        <section className="space-y-2">
          <h2 className="px-[var(--gutter)] text-[20px] font-medium">Tes animes en cours</h2>
          <Rail label="Tes animes en cours">
            {resume.slice(1).map((item) => (
              <AnimeCard
                key={item.key}
                anime={{ slug: item.slug, title: item.title, image: item.image, banner: item.image }}
                resume={item}
              />
            ))}
          </Rail>
        </section>
      ) : null}

      {home.isLoading ? <HomeSkeleton /> : null}

      {home.isError ? (
        <div className="mx-[var(--gutter)] rounded-2xl bg-surface px-6 py-6">
          <p className="font-medium">Impossible de charger le catalogue</p>
          <p className="mt-1 text-sm text-muted">
            {home.error instanceof Error ? home.error.message : "Réessaie dans un instant."}
          </p>
          <Button className="mt-4" onClick={() => void home.refetch()}>
            Réessayer
          </Button>
        </div>
      ) : null}

      {home.data?.map((section) => (
        <SectionRow key={section.id} section={section} />
      ))}

      <RecapCard />
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="space-y-8 px-[var(--gutter)]">
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i} className="space-y-3">
          <Skeleton className="h-6 w-48" />
          <div className="flex gap-4">
            {Array.from({ length: 6 }).map((__, j) => (
              <Skeleton
                key={j}
                className="aspect-[2/3] w-[clamp(140px,11vw,240px)] shrink-0 rounded-[10px]"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
