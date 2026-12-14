import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { AnimeCard } from "@/components/anime-card";
import { Button } from "@/components/ui/button";
import { SeriesRing } from "@/components/progress-ring";
import { continueWatching, useLibraryStore } from "@/lib/anime/library-store";
import { useHydrated } from "@/lib/use-hydrated";

export const Route = createFileRoute("/library")({ component: LibraryPage });

function LibraryPage() {
  const favorites = useLibraryStore((s) => s.favorites);
  const progress = useLibraryStore((s) => s.progress);
  const clearProgress = useLibraryStore((s) => s.clearProgress);
  const hydrated = useHydrated();

  const favoriteList = useMemo(() => Object.values(favorites).reverse(), [favorites]);
  const resume = useMemo(() => continueWatching(progress), [progress]);
  const history = useMemo(
    () =>
      Object.values(progress)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 30),
    [progress],
  );

  if (!hydrated) return <div className="px-[var(--gutter)] py-8" />;

  return (
    <div className="space-y-12 px-[var(--gutter)] pt-8 pb-16 max-md:pt-4">
      <h1 className="text-[34px]">Bibliothèque</h1>

      <section className="space-y-4">
        <h2 className="text-[20px] font-semibold">Favoris</h2>
        {favoriteList.length ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-7">
            {favoriteList.map((anime) => (
              <AnimeCard key={anime.slug} anime={anime} fluid />
            ))}
          </div>
        ) : (
          <p className="px-1 text-sm text-muted">
            Aucun favori. Ouvre la fiche d’un anime pour l’ajouter.
          </p>
        )}
      </section>

      {resume.length ? (
        <section className="space-y-4">
          <h2 className="text-[20px] font-semibold">Où tu en es</h2>
          <div className="flex flex-wrap gap-2">
            {resume.slice(0, 12).map((p) => (
              <SeriesRing key={p.episodeId} entry={p} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-4">
        <h2 className="text-[20px] font-semibold">Reprendre la lecture</h2>
        {resume.length ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-7">
            {resume.map((p) => (
              <AnimeCard
                key={p.episodeId}
                anime={{ slug: p.slug, title: p.animeTitle, image: p.image, banner: p.image }}
                watch={{ id: p.episodeId, lang: p.lang }}
                caption={`Épisode ${p.label}`}
                progress={p.duration > 0 ? p.time / p.duration : undefined}
                fluid
              />
            ))}
          </div>
        ) : (
          <p className="px-1 text-sm text-muted">Rien à reprendre pour le moment</p>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-[20px] font-semibold">Historique</h2>
        {history.length ? (
          <ul className="grid gap-x-8 md:grid-cols-2">
            {history.map((p) => (
              <li key={p.episodeId} className="flex items-center gap-2 border-b border-border">
                <Link
                  to="/watch"
                  search={{ id: p.episodeId, lang: p.lang }}
                  className="flex min-h-14 min-w-0 flex-1 items-center gap-4 px-4 py-2 transition-colors hover:bg-fill-soft"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{p.animeTitle}</span>
                    <span className="block text-[14px] text-muted">
                      Épisode {p.label} · {p.lang === "dub" ? "VF" : "VOSTFR"}
                    </span>
                  </span>
                </Link>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted"
                  aria-label={`Retirer l’épisode ${p.label} de l’historique`}
                  onClick={() => clearProgress(p.episodeId)}
                >
                  <Trash2 className="size-5" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-1 text-sm text-muted">Ton historique est vide</p>
        )}
      </section>
    </div>
  );
}
