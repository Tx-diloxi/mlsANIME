import { useMemo, useState } from "react";
import { Chip } from "@/components/ui/chip";
import { langLabel } from "@/lib/anime/lang";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CoverImage } from "@/components/cover-image";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchPlanning } from "@/lib/anime/functions";
import { useLibraryStore } from "@/lib/anime/library-store";
import { followedSlugs } from "@/lib/anime/progress";
import { useSettingsStore } from "@/lib/settings-store";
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
  const mineOnly = useSettingsStore((s) => s.planningMine);
  const setMineOnly = useSettingsStore((s) => s.setPlanningMine);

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
  const items = (day?.items ?? []).filter((i) => !mineOnly || (hydrated && followed.has(i.slug)));

  return (
    <div className="px-[var(--gutter)] pt-8 pb-16 max-md:pt-4">
      <h1 className="display-title mb-8">Calendrier</h1>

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

      {days.length ? (
        <div className="mt-3">
          <Chip active={mineOnly} onClick={() => setMineOnly(!mineOnly)}>
            Mes séries
          </Chip>
        </div>
      ) : null}

      {day ? (
        <ul className="mt-8 border-t border-border">
          {items.map((item) => {
            const tracked = hydrated && followed.has(item.slug);
            return (
              <li
                key={`${item.slug}-${item.time}-${item.lang}-${item.label}`}
                className="border-b border-border"
              >
                <Link
                  to="/anime/$slug"
                  params={{ slug: item.slug }}
                  search={{ season: "" }}
                  className="group flex min-h-[96px] items-center gap-5 py-4 transition-colors hover:bg-fill-soft md:gap-10 md:px-2"
                >
                  <span className="w-[4.5ch] shrink-0 text-[clamp(1.75rem,4vw,3.5rem)] leading-none font-semibold text-accent tabular-nums [font-stretch:78%] [font-family:var(--font-display)]">
                    {item.time}
                  </span>
                  <CoverImage
                    src={item.image}
                    alt=""
                    seed={item.slug}
                    className="aspect-[2/3] w-[52px] shrink-0 rounded-sm"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[clamp(1.05rem,1.6vw,1.5rem)] font-medium">
                      {item.title}
                    </span>
                    <span className="block truncate text-[14px] text-muted">
                      {item.label} · {langLabel(item.lang)}
                    </span>
                  </span>
                  {tracked ? (
                    <span className="flex items-center gap-1.5 text-[13px] font-medium text-accent max-md:hidden">
                      <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
                      Dans ton suivi
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
      {day && !items.length ? (
        <p className="mt-6 text-sm text-muted">
          {mineOnly && day.items.length
            ? "Aucune de tes séries ne sort ce jour-là"
            : "Aucune sortie ce jour-là"}
        </p>
      ) : null}
    </div>
  );
}
