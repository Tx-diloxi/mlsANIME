import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AnimeCard } from "@/components/anime-card";
import { Hero } from "@/components/hero";
import { EditorialRow, SectionRow } from "@/components/section-row";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { RecapCard, ResumeCard, ResumeEmpty } from "@/components/home-cards";
import { fetchHome, fetchToonakiHome } from "@/lib/anime/functions";
import { useLibraryStore } from "@/lib/anime/library-store";
import { resumeItems } from "@/lib/anime/resume";
import { useTodayFollowed } from "@/lib/use-today";
import { useHydrated } from "@/lib/use-hydrated";
import type { AnimeCard as AnimeCardData } from "@/lib/anime/types";

export const Route = createFileRoute("/")({ component: Home });

const HERO_COUNT = 6;

function Home() {
  const home = useQuery({ queryKey: ["home"], queryFn: () => fetchHome() });
  const toonaki = useQuery({ queryKey: ["toonaki-home"], queryFn: () => fetchToonakiHome() });
  const progress = useLibraryStore((s) => s.progress);
  const reading = useLibraryStore((s) => s.reading);
  const today = useTodayFollowed();
  const hydrated = useHydrated();
  const resume = useMemo(() => resumeItems(progress, reading).slice(0, 12), [progress, reading]);

  // Les cartes éditoriales n'acceptent que de vraies bannières : une affiche portrait y serait rognée.
  const featured = useMemo(() => {
    const seen = new Set<string>();
    const out: AnimeCardData[] = [];
    const sections = home.data ?? [];
    // On privilégie les nouveautés d'anime-sama ; les grands classiques ne servent qu'en dernier recours.
    const ordered = [
      ...sections.filter((s) => s.id !== "classics"),
      ...sections.filter((s) => s.id === "classics"),
    ];
    for (const section of ordered) {
      for (const item of section.items) {
        if (seen.has(item.slug) || !item.banner || item.banner === item.image) continue;
        seen.add(item.slug);
        out.push(item);
      }
    }
    return out.slice(0, HERO_COUNT);
  }, [home.data]);

  return (
    <div className="space-y-10 pt-2 max-md:pt-0">
      {featured.length ? (
        <Hero items={featured} />
      ) : home.isLoading ? (
        <div className="px-[var(--gutter)]">
          <Skeleton className="h-[440px] w-full rounded-panel" />
        </div>
      ) : null}

      {resume[0] ? <ResumeCard item={resume[0]} /> : hydrated ? <ResumeEmpty /> : null}

      {today.length ? (
        <EditorialRow title="Sort aujourd’hui" count={today.length}>
          {today.map((item) => (
            <AnimeCard
              key={`${item.slug}-${item.time}-${item.lang}`}
              anime={{
                slug: item.slug,
                title: item.title,
                image: item.image,
                banner: item.image,
              }}
              caption={`${item.label} · ${item.time}`}
            />
          ))}
        </EditorialRow>
      ) : null}

      {resume.length > 1 ? (
        <EditorialRow title="Tes animes en cours" count={resume.length - 1}>
          {resume.slice(1).map((item) => (
            <AnimeCard
              key={item.key}
              anime={{
                slug: item.slug,
                title: item.title,
                image: item.image,
                banner: item.image,
              }}
              landscape
              resume={item}
            />
          ))}
        </EditorialRow>
      ) : null}

      {home.isLoading ? <HomeSkeleton /> : null}

      {home.isError ? (
        <div className="mx-[var(--gutter)] card px-6 py-6">
          <p className="font-medium">Impossible de charger le catalogue</p>
          <p className="mt-1 text-sm text-muted">
            {home.error instanceof Error ? home.error.message : "Réessaie dans un instant."}
          </p>
          <Button className="mt-4" onClick={() => void home.refetch()}>
            Réessayer
          </Button>
        </div>
      ) : null}

      {[...(home.data ?? []), ...(toonaki.data ?? [])].map((section) => (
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
          <Skeleton className="h-7 w-48" />
          <div className="flex gap-4">
            {Array.from({ length: 6 }).map((__, j) => (
              <Skeleton
                key={j}
                className="aspect-[2/3] w-[clamp(140px,11vw,240px)] shrink-0 rounded-card"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
