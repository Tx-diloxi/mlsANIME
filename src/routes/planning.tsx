import { Chip } from "@/components/ui/chip";
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CoverImage } from "@/components/cover-image";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchPlanning } from "@/lib/anime/functions";
import { useLibraryStore } from "@/lib/anime/library-store";
import { followedSlugs } from "@/lib/anime/progress";
import { useHydrated } from "@/lib/use-hydrated";

export const Route = createFileRoute("/planning")({ component: PlanningPage });

function PlanningPage() {
  const planning = useQuery({
    queryKey: ["planning"],
    queryFn: () => fetchPlanning(),
    staleTime: 10 * 60_000,
  });
  const progress = useLibraryStore((s) => s.progress);
  const favorites = useLibraryStore((s) => s.favorites);
  const hydrated = useHydrated();
  const [picked, setPicked] = useState<number | null>(null);

  // « Suivi » : ajouté aux favoris ou déjà commencé.
  const reading = useLibraryStore((s) => s.reading);
  const followed = useMemo(
    () => followedSlugs(favorites, progress, reading),
    [favorites, progress, reading],
  );

  const days = planning.data ?? [];
  const todayIndex = Math.max(
    0,
    days.findIndex((d) => d.today),
  );
  const index = picked ?? todayIndex;
  const day = days[index];

  return (
    <div className="px-[var(--gutter)] pt-8 pb-16 max-md:pt-4">
      <h1 className="mb-5 text-[40px]">Calendrier</h1>

      {planning.isLoading ? <Skeleton className="h-11 w-full max-w-xl rounded-full" /> : null}
      {planning.isError ? (
        <div>
          <p className="text-sm text-muted">Impossible de charger le planning</p>
          <Button className="mt-4" onClick={() => void planning.refetch()}>
            Réessayer
          </Button>
        </div>
      ) : null}

      {days.length ? (
        <div
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
          role="tablist"
          aria-label="Jours"
        >
          {days.map((d, i) => (
            <Chip
              key={d.date}
              role="tab"
              aria-selected={i === index}
              active={i === index}
              onClick={() => setPicked(i)}
            >
              {d.name}
              <span className="font-normal tabular-nums opacity-70">{d.date}</span>
            </Chip>
          ))}
        </div>
      ) : null}

      {day ? (
        <ul className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
          {day.items.map((item) => {
            const tracked = hydrated && followed.has(item.slug);
            return (
              <li
                key={`${item.slug}-${item.time}-${item.lang}-${item.label}`}
                className="card-soft"
              >
                <Link
                  to="/anime/$slug"
                  params={{ slug: item.slug }}
                  search={{ season: "" }}
                  className="flex min-h-[88px] items-center gap-4 rounded-card px-3 py-3 transition-colors duration-[var(--motion-quick)] hover:bg-fill-soft"
                >
                  <CoverImage
                    src={item.image}
                    alt=""
                    seed={item.slug}
                    className="aspect-[2/3] w-[52px] shrink-0 rounded-sm"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold">{item.title}</span>
                    <span className="block truncate text-[14px] text-muted">
                      {item.label} · {item.lang === "dub" ? "VF" : "VOSTFR"}
                    </span>
                  </span>
                  <span className="flex flex-col items-end">
                    <span className="rounded-full bg-scan px-2.5 py-1 text-[13px] font-semibold text-scan-fg tabular-nums">
                      {item.time}
                    </span>
                    {tracked ? (
                      <span className="mt-1 flex items-center justify-end gap-1.5 text-[12px] font-semibold text-accent">
                        <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
                        Dans ton suivi
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
      {day && !day.items.length ? (
        <p className="mt-6 text-sm text-muted">Aucune sortie ce jour-là</p>
      ) : null}
    </div>
  );
}
