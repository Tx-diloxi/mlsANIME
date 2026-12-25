import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Search as SearchIcon } from "lucide-react";
import { AnimeCard } from "@/components/anime-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchCatalogue, fetchSearch } from "@/lib/anime/functions";
import { Chip } from "@/components/ui/chip";
import type { CatalogueSort, CatalogueType } from "@/lib/anime/types";
import { MOODS, MoodTiles } from "@/components/mood-tiles";
import { EmptyState, LampionLoading } from "@/components/empty-state";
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
  const [type, setType] = useState<CatalogueType | "">("");
  const [tri, setTri] = useState<CatalogueSort>("pertinence");
  const [yearKey, setYearKey] = useState("all");
  const years = YEARS.find((y) => y.key === yearKey) ?? YEARS[0];
  const debounced = useDebounced(query, 350);
  const searching = debounced.trim().length > 1;

  const results = useQuery({
    queryKey: ["search", debounced.trim()],
    queryFn: () => fetchSearch({ data: { query: debounced } }),
    enabled: searching,
  });

  // Catalogue, avec genre, tri et années choisis (sans filtre : le catalogue entier).
  const catalogue = useInfiniteQuery({
    queryKey: ["catalogue", genre, type, tri, yearKey],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchCatalogue({
        data: {
          page: pageParam,
          genre,
          type: type || undefined,
          tri,
          anneeMin: years.min,
          anneeMax: years.max,
        },
      }),
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled: !searching,
    staleTime: 10 * 60_000,
  });
  const filtered = Boolean(genre) || Boolean(type) || tri !== "pertinence" || yearKey !== "all";

  return (
    <div className="px-[var(--gutter)] pt-6 pb-16 max-md:pt-2">
      <h1 className="display-title mb-10">Explorer</h1>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-5 z-[1] size-[22px] -translate-y-1/2 text-muted" />
        <Input
          value={query}
          onChange={(event) => {
            const next = event.target.value;
            setQuery(next);
            void navigate({ search: { q: next }, replace: true });
          }}
          placeholder="Rechercher un anime…"
          className="h-20 rounded-none border-0 border-b-2 border-fg/25 bg-transparent pl-14 text-[clamp(1.5rem,3vw,2.5rem)] shadow-none focus-visible:border-accent focus-visible:ring-0"
          ref={inputRef}
        />
      </div>

      {searching ? (
        <div className="mt-10">
          {results.isFetching ? (
            <>
              <LampionLoading />
              <GridSkeleton />
            </>
          ) : null}
          {results.isError ? (
            <EmptyState
              label="Lampion, triste, la recherche a échoué"
              title="La recherche a échoué"
            >
              Réessaie dans un instant.
            </EmptyState>
          ) : null}
          {results.data && !results.isFetching ? (
            results.data.length ? (
              <div className={GRID}>
                {results.data.map((anime) => (
                  <AnimeCard key={anime.slug} anime={anime} fluid />
                ))}
              </div>
            ) : (
              <EmptyState label="Lampion, triste, ne trouve rien" title="Rien trouvé">
                Aucun anime pour « {debounced.trim()} ». Essaie une autre orthographe.
              </EmptyState>
            )
          ) : null}
        </div>
      ) : (
        <div className="mt-10">
          <h2 className="mb-4 section-title">Parcourir par ambiance</h2>
          <MoodTiles active={genre} onPick={setGenre} />
        </div>
      )}

      {!searching ? (
        <div className="mt-10">
          <h2 className="mb-4 section-title">Filtrer</h2>
          <div className="flex flex-col gap-3">
            <FilterRow label="Type">
              {TYPES.map((o) => (
                <Chip key={o.value} active={type === o.value} onClick={() => setType(o.value)}>
                  {o.label}
                </Chip>
              ))}
            </FilterRow>
            <FilterRow label="Tri">
              {SORTS.map((o) => (
                <Chip key={o.value} active={tri === o.value} onClick={() => setTri(o.value)}>
                  {o.label}
                </Chip>
              ))}
            </FilterRow>
            <FilterRow label="Sortie">
              {YEARS.map((y) => (
                <Chip key={y.key} active={yearKey === y.key} onClick={() => setYearKey(y.key)}>
                  {y.label}
                </Chip>
              ))}
            </FilterRow>
            {filtered ? (
              <div>
                <Button
                  variant="subtle"
                  size="sm"
                  onClick={() => {
                    setGenre("");
                    setType("");
                    setTri("pertinence");
                    setYearKey("all");
                  }}
                >
                  Réinitialiser les filtres
                </Button>
              </div>
            ) : null}
          </div>

          <h2 className="mt-14 mb-5 section-title">
            {genre ? (MOODS.find((m) => m.genre === genre)?.label ?? genre) : "Catalogue"}
          </h2>
          {catalogue.isLoading ? (
            <>
              <LampionLoading text="Lampion feuillette le catalogue…" />
              <GridSkeleton />
            </>
          ) : null}
          {catalogue.isError ? (
            <EmptyState
              label="Lampion, triste, n'arrive pas à charger"
              title="Catalogue injoignable"
            >
              Impossible de charger le catalogue pour le moment.
            </EmptyState>
          ) : null}
          {catalogue.data && !catalogue.data.pages[0]?.items.length ? (
            <EmptyState label="Lampion, triste, ne trouve rien" title="Rien pour ces filtres">
              Essaie d’en retirer un.
            </EmptyState>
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
        <Skeleton key={i} className="aspect-[2/3] w-full rounded-card" />
      ))}
    </div>
  );
}

const TYPES: { value: CatalogueType | ""; label: string }[] = [
  { value: "", label: "Tout" },
  { value: "Anime", label: "Animes" },
  { value: "Scans", label: "Scans" },
  { value: "Film", label: "Films" },
];

const SORTS: { value: CatalogueSort; label: string }[] = [
  { value: "pertinence", label: "Pertinence" },
  { value: "recent", label: "Récents" },
  { value: "note", label: "Mieux notés" },
  { value: "titre", label: "A → Z" },
];

const YEARS: { key: string; label: string; min?: number; max?: number }[] = [
  { key: "all", label: "Toutes" },
  { key: "2020", label: "2020 et après", min: 2020 },
  { key: "2010", label: "2010–2019", min: 2010, max: 2019 },
  { key: "2000", label: "2000–2009", min: 2000, max: 2009 },
  { key: "old", label: "Avant 2000", max: 1999 },
];

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1"
    >
      <span className="w-14 shrink-0 text-[14px] font-medium text-muted">{label}</span>
      {children}
    </div>
  );
}
