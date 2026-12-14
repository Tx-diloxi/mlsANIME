import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Search as SearchIcon } from "lucide-react";
import { AnimeCard } from "@/components/anime-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchCatalogue, fetchGenre, fetchSearch } from "@/lib/anime/functions";
import { MOODS, MoodTiles } from "@/components/mood-tiles";
import { useDebounced } from "@/lib/use-debounced";

export const Route = createFileRoute("/search")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search.q === "string" ? search.q : "",
  }),
  component: SearchPage,
});

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-7";

function SearchPage() {
  const { q: initial } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useState(initial);
  // Le focus automatique n'a de sens qu'avec un clavier : sur mobile il ferait surgir le clavier virtuel.
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  }, []);
  const [genre, setGenre] = useState("");
  const debounced = useDebounced(query, 350);
  const searching = debounced.trim().length > 1;

  const results = useQuery({
    queryKey: ["search", debounced.trim()],
    queryFn: () => fetchSearch({ data: { query: debounced } }),
    enabled: searching,
  });

  const byGenre = useQuery({
    queryKey: ["genre", genre],
    queryFn: () => fetchGenre({ data: { genre } }),
    enabled: !searching && Boolean(genre),
    staleTime: 10 * 60_000,
  });

  const catalogue = useInfiniteQuery({
    queryKey: ["catalogue"],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchCatalogue({ data: { page: pageParam } }),
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled: !searching && !genre,
  });

  return (
    <div className="px-[var(--gutter)] pt-8 pb-16 max-md:pt-4">
      <h1 className="mb-5 text-[34px]">Explorer</h1>
      <div className="relative max-w-2xl">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
        <Input
          value={query}
          onChange={(event) => {
            const next = event.target.value;
            setQuery(next);
            void navigate({ search: { q: next }, replace: true });
          }}
          placeholder="Rechercher un anime"
          className="pl-11"
          ref={inputRef}
        />
      </div>

      {searching ? (
        <div className="mt-10">
          {results.isFetching ? <GridSkeleton /> : null}
          {results.isError ? (
            <p className="text-sm text-muted">La recherche a échoué. Réessaie dans un instant.</p>
          ) : null}
          {results.data && !results.isFetching ? (
            results.data.length ? (
              <div className={GRID}>
                {results.data.map((anime) => (
                  <AnimeCard key={anime.slug} anime={anime} fluid />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">Aucun anime trouvé pour « {debounced.trim()} ».</p>
            )
          ) : null}
        </div>
      ) : (
        <div className="mt-10">
          <h2 className="mb-4 text-[20px] font-semibold">Parcourir par ambiance</h2>
          <MoodTiles active={genre} onPick={setGenre} />
        </div>
      )}

      {!searching && genre ? (
        <div className="mt-10">
          <h2 className="mb-5 text-[20px] font-semibold">
            {MOODS.find((m) => m.genre === genre)?.label ?? genre}
          </h2>
          {byGenre.isLoading ? <GridSkeleton /> : null}
          {byGenre.isError ? (
            <p className="text-sm text-muted">Impossible de charger ce genre</p>
          ) : null}
          <div className={GRID}>
            {byGenre.data?.map((anime) => (
              <AnimeCard key={anime.slug} anime={anime} fluid />
            ))}
          </div>
        </div>
      ) : null}

      {!searching && !genre ? (
        <div className="mt-10">
          <h2 className="mb-5 text-[20px] font-semibold">Catalogue</h2>
          {catalogue.isLoading ? <GridSkeleton /> : null}
          {catalogue.isError ? (
            <p className="text-sm text-muted">Impossible de charger le catalogue</p>
          ) : null}
          <div className={GRID}>
            {catalogue.data?.pages
              .flatMap((p) => p.items)
              .map((anime) => (
                <AnimeCard key={anime.slug} anime={anime} fluid />
              ))}
          </div>
          {catalogue.hasNextPage ? (
            <Button
              variant="subtle"
              className="mt-10"
              disabled={catalogue.isFetchingNextPage}
              onClick={() => void catalogue.fetchNextPage()}
            >
              {catalogue.isFetchingNextPage ? "Chargement…" : "Voir plus"}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className={GRID}>
      {Array.from({ length: 10 }).map((_, i) => (
        <Skeleton key={i} className="aspect-[2/3] w-full rounded-[14px]" />
      ))}
    </div>
  );
}
