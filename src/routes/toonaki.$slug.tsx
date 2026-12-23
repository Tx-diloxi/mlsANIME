import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Heart, Link2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimeCard } from "@/components/anime-card";
import { LampionLoading } from "@/components/empty-state";
import { StatusPicker } from "@/components/status-picker";
import { fetchSearch, fetchToonakiSeries } from "@/lib/anime/functions";
import { toonakiSlug } from "@/lib/anime/sources";
import { useLibraryStore } from "@/lib/anime/library-store";
import { imageUrl } from "@/lib/image-url";
import { posterTitleSize } from "@/lib/title-size";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/toonaki/$slug")({
  component: ToonakiSeriesPage,
});

/** Fiche d'une œuvre Toonaki : chapitres et favoris, lecture sur toonaki.com. */
function ToonakiSeriesPage() {
  const { slug } = Route.useParams();
  const [expanded, setExpanded] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);

  const series = useQuery({
    queryKey: ["toonaki", slug],
    queryFn: () => fetchToonakiSeries({ data: { slug } }),
  });

  const fullSlug = toonakiSlug(slug);
  const favorite = useLibraryStore((s) => Boolean(s.favorites[fullSlug]));
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const hydrated = useHydrated();

  const equivalent = useQuery({
    queryKey: ["toonaki-equivalent", slug],
    queryFn: () => fetchSearch({ data: { query: series.data?.title ?? "" } }),
    enabled: syncOpen && Boolean(series.data?.title),
  });

  if (series.isLoading) {
    return (
      <div className="space-y-4 px-[var(--gutter)] py-8">
        <LampionLoading text="Lampion ouvre la fiche Toonaki…" />
        <Skeleton className="h-64 w-full rounded-card" />
        <Skeleton className="h-8 w-72" />
      </div>
    );
  }
  if (series.isError || !series.data) {
    return (
      <div className="px-[var(--gutter)] py-8">
        <p className="font-medium">Œuvre Toonaki introuvable</p>
        <p className="mt-1 text-sm text-muted">
          {series.error instanceof Error ? series.error.message : "Réessaie dans un instant."}
        </p>
        <Button className="mt-4" onClick={() => void series.refetch()}>
          Réessayer
        </Button>
      </div>
    );
  }

  const data = series.data;
  const first = data.chapters[0];
  const readUrl = first?.url ?? "https://toonaki.com/fr";

  return (
    <div>
      <div
        data-bleed
        className="relative isolate flex min-h-[78svh] flex-col justify-end overflow-hidden max-md:-mt-[calc(var(--nav-h)+env(safe-area-inset-top))]"
      >
        {data.image ? (
          <img
            src={imageUrl(data.image)}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 -z-20 size-full scale-110 object-cover opacity-55 blur-[6px]"
          />
        ) : null}
        <div className="absolute inset-0 -z-10 poster-scrim" />

        <div className="grid items-end gap-8 px-[var(--gutter)] pt-28 pb-10 md:grid-cols-[minmax(0,1fr)_minmax(300px,460px)] md:gap-16 md:pb-14">
          <div className="min-w-0">
            <span className="mb-3 inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[12px] font-medium text-white/90">
              Toonaki · {data.genres[0] ?? "Scan VF"}
            </span>
            <h1 className={cn("display-title text-white", posterTitleSize(data.title))}>
              {data.title}
            </h1>
            {data.author ? (
              <p className="mt-2 text-[15px] text-white/75">Par {data.author}</p>
            ) : null}
          </div>
          <div className="min-w-0">
            <p
              className={cn(
                "max-w-2xl text-[15px] leading-relaxed text-white/85",
                !expanded && "line-clamp-4",
              )}
            >
              {data.description || `Lire ${data.title} en scan VF sur Toonaki.`}
            </p>
            {data.description.length > 180 ? (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="mt-1 min-h-11 text-[14px] font-medium text-accent"
              >
                {expanded ? "Réduire" : "Lire la suite"}
              </button>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button asChild>
                <a href={readUrl} target="_blank" rel="noopener noreferrer">
                  <Play className="size-4 fill-current" />
                  {first ? "Lire sur Toonaki" : "Ouvrir sur Toonaki"}
                  <ExternalLink className="size-4" />
                </a>
              </Button>
              <Button
                variant={hydrated && favorite ? "accent" : "subtle"}
                onClick={() =>
                  toggleFavorite({
                    slug: fullSlug,
                    title: data.title,
                    image: data.image,
                    banner: data.banner,
                    source: "toonaki",
                  })
                }
              >
                <Heart className={cn("size-4", hydrated && favorite && "fill-current")} />
                {hydrated && favorite ? "Dans les favoris" : "Ajouter aux favoris"}
              </Button>
              <Button variant="subtle" onClick={() => setSyncOpen((v) => !v)}>
                <Link2 className="size-4" />
                Voir sur Anime-Sama
              </Button>
            </div>
            {hydrated && favorite ? (
              <div className="mt-3">
                <StatusPicker slug={fullSlug} />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="px-[var(--gutter)] py-8">
        {data.genres.length ? (
          <div className="mb-6 flex flex-wrap gap-2">
            {data.genres.map((genre) => (
              <Chip key={genre} active={false}>
                {genre}
              </Chip>
            ))}
          </div>
        ) : null}

        {syncOpen ? (
          <section className="mb-10">
            <h2 className="mb-4 section-title">Équivalent sur Anime-Sama</h2>
            {equivalent.isLoading ? (
              <LampionLoading text="Lampion cherche une correspondance…" />
            ) : null}
            {equivalent.data?.length ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4">
                {equivalent.data.slice(0, 4).map((card) => (
                  <AnimeCard key={card.slug} anime={card} fluid />
                ))}
              </div>
            ) : equivalent.data && !equivalent.isLoading ? (
              <p className="text-sm text-muted">Aucune fiche correspondante sur Anime-Sama.</p>
            ) : null}
          </section>
        ) : null}

        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="section-title">Chapitres</h2>
          <p className="text-[13px] text-muted">
            {data.totalChapters
              ? `${data.totalChapters} chapitres publiés · lecture sur Toonaki`
              : "Lecture sur Toonaki (compte gratuit requis)"}
          </p>
        </div>
        {data.chapters.length ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2">
            {data.chapters.map((c) => (
              <a
                key={c.number}
                href={c.url}
                target="_blank"
                rel="noopener noreferrer"
                title={c.age ? `Chapitre ${c.number} · ${c.age}` : `Chapitre ${c.number}`}
                className="chip px-0 tabular-nums"
              >
                {c.number}
              </a>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Aucun chapitre répertorié pour le moment</p>
        )}
      </div>
    </div>
  );
}
