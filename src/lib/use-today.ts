import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPlanning } from "@/lib/anime/functions";
import { useLibraryStore } from "@/lib/anime/library-store";
import { followedSlugs } from "@/lib/anime/progress";
import { useHydrated } from "@/lib/use-hydrated";
import type { PlanningItem } from "@/lib/anime/types";

/** Sorties d'aujourd'hui parmi les animes que tu suis (favoris, épisodes ouverts, scans lus). */
export function useTodayFollowed(): PlanningItem[] {
  const hydrated = useHydrated();
  const favorites = useLibraryStore((s) => s.favorites);
  const progress = useLibraryStore((s) => s.progress);
  const reading = useLibraryStore((s) => s.reading);
  const planning = useQuery({
    queryKey: ["planning"],
    queryFn: () => fetchPlanning(),
    staleTime: 10 * 60_000,
  });
  return useMemo(() => {
    if (!hydrated) return [];
    const followed = followedSlugs(favorites, progress, reading);
    const today = planning.data?.find((d) => d.today);
    return (today?.items ?? []).filter((item) => followed.has(item.slug));
  }, [hydrated, favorites, progress, reading, planning.data]);
}
