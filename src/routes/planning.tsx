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
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/planning")({ component: PlanningPage });

function PlanningPage() {
  const planning = useQuery({
    queryKey: ["planning"], queryFn: () => fetchPlanning(),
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
      <h1 className="mb-5 text-[34px]">Planning</h1>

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
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Jours">
          {days.map((d, i) => (
            <button
              key={d.date}
              type="button"
              role="tab"
              aria-selected={i === index}
              onClick={() => setPicked(i)}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-5 text-[14px] font-semibold transition-colors duration-[var(--motion-quick)]",
                i === index ? "bg-fg text-bg" : "bg-fill text-muted hover:bg-fill-hover hover:text-fg",
              )}
            >
              {d.name}
              <span className="font-normal tabular-nums opacity-70">{d.date}</span>
            </button>
          ))}
        </div>
      ) : null}

      {day ? (
        <ul className="mt-6 grid gap-x-8 md:grid-cols-2">
          {day.items.map((item) => {
            const tracked = hydrated && followed.has(item.slug);
            return (
              <li key={`${item.slug}-${item.time}-${item.lang}-${item.label}`} className="border-b border-border">
                <Link
                  to="/anime/$slug"
                  params={{ slug: item.slug }}
                  search={{ season: "" }}
                  className="flex min-h-[88px] items-center gap-4 px-2 py-3 transition-colors duration-[var(--motion-quick)] hover:bg-fill-soft"
                >
                  <CoverImage
                    src={item.image}
                    alt=""
                    seed={item.slug}
                    className="aspect-[2/3] w-12 shrink-0 rounded-lg"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] font-semibold">{item.title}</span>
                    <span className="block truncate text-[14px] text-muted">
                      {item.label} · {item.lang === "dub" ? "VF" : "VOSTFR"}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-[14px] tabular-nums">{item.time}</span>
                    {tracked ? (
                      <span className="flex items-center justify-end gap-1.5 text-[12px] text-accent">
                        <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
                        Suivi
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
