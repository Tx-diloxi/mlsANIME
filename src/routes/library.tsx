import { Lampion } from "@/components/lampion";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus } from "lucide-react";
import { AnimeCard } from "@/components/anime-card";
import { Button } from "@/components/ui/button";
import { SeriesRow } from "@/components/series-row";
import { SwipeRow } from "@/components/swipe-row";
import {
  STATUS_LABELS,
  useLibraryStore,
  type LibraryData,
  type SeriesStatus,
} from "@/lib/anime/library-store";
import { Chip } from "@/components/ui/chip";
import { resumeItems } from "@/lib/anime/resume";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";
import { langLabel } from "@/lib/anime/lang";

const PREVIEW = 12;

/** Affiche les premiers éléments d'une longue liste, avec un bouton pour tout déplier. */
function useFold<T>(items: T[], size = PREVIEW) {
  const [open, setOpen] = useState(false);
  const hidden = open ? 0 : Math.max(0, items.length - size);
  const shown = hidden ? items.slice(0, size) : items;
  const toggle =
    items.length > size ? (
      <Button variant="soft" className="self-start" onClick={() => setOpen(!open)}>
        {open ? "Réduire" : `Voir tout (${items.length})`}
      </Button>
    ) : null;
  return { shown, toggle };
}

export const Route = createFileRoute("/library")({ component: LibraryPage });

function LibraryPage() {
  const favorites = useLibraryStore((s) => s.favorites);
  const progress = useLibraryStore((s) => s.progress);
  const hydrated = useHydrated();

  const statuses = useLibraryStore((s) => s.statuses);
  const [picked, setStatusFilter] = useState<SeriesStatus | "all">("all");
  const allFavorites = useMemo(() => Object.values(favorites).reverse(), [favorites]);
  const statusCounts = useMemo(() => {
    const counts: Partial<Record<SeriesStatus, number>> = {};
    for (const a of allFavorites) {
      const s = statuses[a.slug];
      if (s) counts[s] = (counts[s] ?? 0) + 1;
    }
    return counts;
  }, [allFavorites, statuses]);
  // Un filtre sans plus aucune série retombe sur « Tous ».
  const statusFilter = picked === "all" || statusCounts[picked] ? picked : "all";
  const favoriteList = useMemo(
    () =>
      statusFilter === "all"
        ? allFavorites
        : allFavorites.filter((a) => statuses[a.slug] === statusFilter),
    [allFavorites, statuses, statusFilter],
  );
  const reading = useLibraryStore((s) => s.reading);
  const resume = useMemo(() => resumeItems(progress, reading), [progress, reading]);
  const history = useMemo(
    () =>
      Object.values(progress)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 30),
    [progress],
  );

  // Modification façon iOS : on retire sans confirmation, mais « Annuler » reste proposé quelques secondes.
  const [editing, setEditing] = useState(false);
  const [undo, setUndo] = useState<{ label: string; restore: LibraryData } | null>(null);
  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), 6000);
    return () => window.clearTimeout(timer);
  }, [undo]);
  const remove = (label: string, apply: () => void) => {
    const { favorites, progress, reading } = useLibraryStore.getState();
    apply();
    setUndo({ label, restore: { favorites, progress, reading } });
  };

  const favoritesFold = useFold(favoriteList);
  const resumeFold = useFold(resume);
  const historyFold = useFold(history, 8);

  if (!hydrated) return <div className="px-[var(--gutter)] py-8" />;

  return (
    <div className="space-y-12 px-[var(--gutter)] pt-8 pb-16 max-md:pt-4">
      <div className="flex items-end justify-between gap-4">
        <h1 className="display-title">Suivi</h1>
        {favoriteList.length + resume.length + history.length ? (
          <Button
            variant={editing ? "subtle" : "soft"}
            size="sm"
            className={cn(editing && "bg-accent text-accent-fg hover:bg-accent-hover")}
            onClick={() => setEditing(!editing)}
          >
            {editing ? "OK" : "Modifier"}
          </Button>
        ) : null}
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-[24px]">Favoris</h2>
        {Object.keys(statusCounts).length ? (
          <div
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
            role="group"
            aria-label="Filtrer par statut"
          >
            <Chip active={statusFilter === "all"} onClick={() => setStatusFilter("all")}>
              Tous
              <span className="font-normal tabular-nums opacity-70">{allFavorites.length}</span>
            </Chip>
            {(Object.keys(STATUS_LABELS) as SeriesStatus[]).map((value) =>
              statusCounts[value] ? (
                <Chip
                  key={value}
                  active={statusFilter === value}
                  onClick={() => setStatusFilter(value)}
                >
                  {STATUS_LABELS[value]}
                  <span className="font-normal tabular-nums opacity-70">{statusCounts[value]}</span>
                </Chip>
              ) : null,
            )}
          </div>
        ) : null}
        {favoriteList.length ? (
          <div className="stagger grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-x-3 gap-y-6 md:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] md:gap-x-4 md:gap-y-7">
            {favoritesFold.shown.map((anime, i) => (
              <div
                key={anime.slug}
                className="relative"
                style={{ "--i": i } as React.CSSProperties}
              >
                <div className={cn(editing && "pointer-events-none")}>
                  <AnimeCard anime={anime} fluid />
                </div>
                {editing ? (
                  <button
                    type="button"
                    aria-label={`Retirer ${anime.title} des favoris`}
                    onClick={() =>
                      remove(`${anime.title} retiré des favoris`, () =>
                        useLibraryStore.getState().toggleFavorite(anime),
                      )
                    }
                    className="absolute -top-2 -left-2 z-10 flex size-7 items-center justify-center rounded-full bg-danger text-white shadow-lg active:scale-90"
                  >
                    <Minus className="size-4" strokeWidth={3} />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="px-1 text-sm text-muted">
            Aucun favori. Ouvre la fiche d’un anime pour l’ajouter.
          </p>
        )}
        {favoritesFold.toggle}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-[24px]">Où tu en es</h2>
        {resume.length ? (
          <ul className="stagger grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {resumeFold.shown.map((item, i) => (
              <li key={item.key} style={{ "--i": i } as React.CSSProperties}>
                <SwipeRow
                  editing={editing}
                  onRemove={() =>
                    remove(`${item.title} retiré du suivi`, () =>
                      useLibraryStore.getState().removeSeries(item.slug, item.base, item.kind),
                    )
                  }
                >
                  <SeriesRow item={item} />
                </SwipeRow>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center gap-4 px-1">
            <Lampion
              pose="rest"
              label="Lampion dort, sa lumière baissée"
              className="h-24 w-auto shrink-0"
            />
            <p className="text-sm text-muted">Rien à reprendre pour le moment</p>
          </div>
        )}
        {resumeFold.toggle}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-[24px]">Historique</h2>
        {history.length ? (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
            {historyFold.shown.map((p) => (
              <li key={p.episodeId}>
                <SwipeRow
                  editing={editing}
                  onRemove={() =>
                    remove(`Épisode ${p.label} retiré de l’historique`, () =>
                      useLibraryStore.getState().clearProgress(p.episodeId),
                    )
                  }
                >
                  <Link
                    to="/watch"
                    search={{ id: p.episodeId, lang: p.lang }}
                    className="card-soft flex min-h-14 min-w-0 items-center gap-4 px-5 py-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.animeTitle}</span>
                      <span className="block text-[14px] text-muted">
                        Épisode {p.label} · {langLabel(p.lang)}
                      </span>
                    </span>
                  </Link>
                </SwipeRow>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-1 text-sm text-muted">Ton historique est vide</p>
        )}
        {historyFold.toggle}
      </section>
      {undo ? (
        <div
          role="status"
          className="surface materialize fixed inset-x-4 bottom-[calc(var(--dock-h)+16px)] z-50 mx-auto flex max-w-[480px] items-center justify-between gap-3 rounded-full py-2 pr-2 pl-5 md:bottom-6"
        >
          <span className="min-w-0 truncate text-[14px]">{undo.label}</span>
          <Button
            variant="default"
            size="sm"
            onClick={() => {
              useLibraryStore.setState(undo.restore);
              setUndo(null);
            }}
          >
            Annuler
          </Button>
        </div>
      ) : null}
    </div>
  );
}
