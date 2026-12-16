import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, Heart, RotateCcw, Play } from "lucide-react";
import { CoverImage } from "@/components/cover-image";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchAnime, fetchEpisodes, fetchScans } from "@/lib/anime/functions";
import { readingKey, useLibraryStore, type WatchProgress } from "@/lib/anime/library-store";
import { parseEpisodeId } from "@/lib/anime/format";
import { seenIndex } from "@/lib/anime/progress";
import { LangToggle } from "@/components/lang-toggle";
import { cn } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";

export const Route = createFileRoute("/anime/$slug")({
  validateSearch: (search: Record<string, unknown>) => ({
    season: typeof search.season === "string" ? search.season : "",
  }),
  component: AnimePage,
});

function AnimePage() {
  const { slug } = Route.useParams();
  const { season: seasonParam } = Route.useSearch();
  const navigate = Route.useNavigate();

  const anime = useQuery({
    queryKey: ["anime", slug],
    queryFn: () => fetchAnime({ data: { slug } }),
  });

  const seasons = anime.data?.seasons ?? [];
  const season = seasons.find((s) => s.base === seasonParam) ?? seasons[0];

  const episodes = useQuery({
    queryKey: ["episodes", slug, season?.base],
    queryFn: () => fetchEpisodes({ data: { slug, base: season!.base } }),
    enabled: Boolean(season) && season?.kind !== "scan",
  });

  const isScan = season?.kind === "scan";
  const scans = useQuery({
    queryKey: ["scans", slug, season?.base],
    queryFn: () => fetchScans({ data: { slug, base: season!.base } }),
    enabled: isScan,
  });

  const lang = useLibraryStore((s) => s.lang);
  const setLang = useLibraryStore((s) => s.setLang);
  const favorite = useLibraryStore((s) => Boolean(s.favorites[slug]));
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const progress = useLibraryStore((s) => s.progress);
  const reading = useLibraryStore((s) => s.reading);
  const moveCursor = useLibraryStore((s) => s.moveCursor);

  const hydrated = useHydrated();
  const [expanded, setExpanded] = useState(false);

  const list = useMemo(
    () => (episodes.data ?? []).filter((e) => (lang === "dub" ? e.dub : e.sub)),
    [episodes.data, lang],
  );

  if (anime.isLoading) {
    return (
      <div className="space-y-4 px-[var(--gutter)] py-8">
        <Skeleton className="h-64 w-full rounded-3xl" />
        <Skeleton className="h-8 w-72" />
      </div>
    );
  }
  if (anime.isError || !anime.data) {
    return (
      <div className="px-[var(--gutter)] py-8">
        <p className="font-medium">Anime introuvable</p>
        <p className="mt-1 text-sm text-muted">
          {anime.error instanceof Error ? anime.error.message : "Réessaie dans un instant."}
        </p>
        <Button className="mt-4" onClick={() => void anime.refetch()}>
          Réessayer
        </Button>
      </div>
    );
  }

  const data = anime.data;

  // Dernier épisode ouvert de cette série : c'est lui que le bouton principal reprend.
  const last = hydrated
    ? Object.values(progress).reduce<WatchProgress | undefined>(
        (best, p) => (p.slug === slug && (!best || p.updatedAt > best.updatedAt) ? p : best),
        undefined,
      )
    : undefined;
  const lastParsed = last ? parseEpisodeId(last.episodeId) : null;
  const lastSeason = lastParsed ? seasons.find((s) => s.base === lastParsed.base) : undefined;
  const seen = season && hydrated ? seenIndex(progress, slug, season.base) : 0;
  const read = hydrated && season ? reading[readingKey(slug, season.base)] : undefined;
  const firstEpisode = list[0];
  const scanTarget = isScan
    ? {
        chapter: read?.chapter ?? scans.data?.chapters[0]?.number,
        text: read ? `Reprendre le chapitre ${read.chapter}` : "Lire le premier chapitre",
      }
    : null;
  const playTarget = isScan
    ? null
    : last
      ? {
          id: last.episodeId,
          lang: last.lang,
          text: `Reprendre ${lastSeason ? `${lastSeason.label} · ` : ""}E${last.label}`,
        }
      : firstEpisode
        ? { id: firstEpisode.id, lang, text: "Lire l’épisode 1" }
        : null;

  return (
    <div>
      <div className="relative mx-[var(--gutter)] mt-2 h-80 overflow-hidden rounded-[36px] max-md:mx-0 max-md:-mt-[calc(var(--nav-h)+env(safe-area-inset-top))] max-md:h-[288px] max-md:rounded-none">
        <img
          src={data.banner}
          alt=""
          referrerPolicy="no-referrer"
          className={cn(
            "size-full object-cover",
            // Une vraie bannière reste nette ; une affiche portrait est floutée pour servir de fond.
            data.banner !== data.image
              ? "object-top opacity-80"
              : "scale-110 opacity-90 blur-[3px] saturate-125",
          )}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-bg from-[3%] via-bg/20 via-45% to-transparent" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent md:hidden" />
      </div>

      <div className="-mt-44 flex gap-8 px-[calc(var(--gutter)+24px)] max-md:flex-col max-md:px-[calc(var(--gutter)+8px)]">
        <CoverImage
          src={data.image}
          alt={data.title}
          seed={slug}
          className="relative aspect-[2/3] w-52 shrink-0 rounded-[28px] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.8)] max-md:w-32"
        />
        <div className="relative min-w-0 self-end">
          <h1 className="text-[40px] md:text-[56px]">{data.title}</h1>
          <p
            className={cn(
              "mt-3 max-w-2xl text-[14px] leading-relaxed text-muted",
              !expanded && "line-clamp-3",
            )}
          >
            {data.description}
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
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {scanTarget?.chapter != null && season ? (
              <Button asChild>
                <Link to="/read" search={{ slug, base: season.base, chapter: scanTarget.chapter }}>
                  <Play className="size-4 fill-current" />
                  {scanTarget.text}
                </Link>
              </Button>
            ) : null}
            {playTarget ? (
              <Button asChild>
                <Link to="/watch" search={{ id: playTarget.id, lang: playTarget.lang }}>
                  <Play className="size-4 fill-current" />
                  {playTarget.text}
                </Link>
              </Button>
            ) : null}
            <Button
              variant={hydrated && favorite ? "accent" : "outline"}
              onClick={() =>
                toggleFavorite({
                  slug,
                  title: data.title,
                  image: data.image,
                  banner: data.banner,
                })
              }
            >
              <Heart className={cn("size-4", hydrated && favorite && "fill-current")} />
              {hydrated && favorite ? "Dans les favoris" : "Ajouter aux favoris"}
            </Button>
            <LangToggle lang={lang} onChange={setLang} />
          </div>
        </div>
      </div>

      <div className="px-[var(--gutter)] py-8">
        {seasons.length > 1 ? (
          <div className="mb-5 flex flex-wrap gap-2">
            {seasons.map((s) => (
              <button
                key={s.base}
                type="button"
                onClick={() => void navigate({ search: { season: s.base }, replace: true })}
                className={cn(
                  "inline-flex h-11 items-center rounded-full px-5 text-[14px] font-semibold transition-colors duration-[var(--motion-quick)]",
                  s.base === season?.base
                    ? "bg-fg font-semibold text-bg"
                    : "bg-fill text-fg/85 hover:bg-fill-hover",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        ) : null}

        {!seasons.length ? (
          <p className="text-sm text-muted">Aucun épisode publié pour le moment</p>
        ) : null}
        {!isScan && episodes.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-[76px] w-full rounded-[24px]" />
            ))}
          </div>
        ) : null}
        {!isScan && episodes.data && !list.length ? (
          <p className="text-sm text-muted">
            Aucun épisode en {lang === "dub" ? "VF" : "VOSTFR"} pour cette saison
          </p>
        ) : null}

        {isScan ? (
          <div>
            {scans.isLoading ? <Skeleton className="h-40 w-full rounded-[24px]" /> : null}
            {scans.isError ? <p className="text-sm text-muted">Scans indisponibles</p> : null}
            {scans.data && !scans.data.chapters.length ? (
              <p className="text-sm text-muted">Aucun chapitre publié pour le moment</p>
            ) : null}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2">
              {scans.data?.chapters.map((c) => (
                <Link
                  key={c.number}
                  to="/read"
                  search={{ slug, base: season!.base, chapter: c.number }}
                  className={cn(
                    "flex h-12 items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-colors active:scale-[0.96]",
                    read?.chapter === c.number
                      ? "bg-scan font-semibold text-scan-fg"
                      : read && c.number < read.max
                        ? "bg-success/15 text-success hover:bg-success/25"
                        : "bg-fill-soft text-fg shadow-[var(--shadow-border)] hover:bg-fill",
                  )}
                >
                  {c.number}
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <ul
          className={cn("grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2", isScan && "hidden")}
        >
          {list.map((ep, i) => {
            const p = hydrated ? progress[ep.id] : undefined;
            const isSeen = hydrated && (parseEpisodeId(ep.id)?.index ?? 0) < seen;
            const isLast = hydrated && last?.episodeId === ep.id;
            return (
              <li
                key={ep.id}
                className="flex items-center rounded-[24px] bg-fill-soft pr-2 shadow-[var(--shadow-border)]"
              >
                <Link
                  to="/watch"
                  search={{ id: ep.id, lang }}
                  className="flex min-h-[72px] min-w-0 flex-1 items-center gap-4 rounded-[24px] px-5 py-2 transition-colors duration-[var(--motion-quick)] hover:bg-fill-soft active:bg-fill"
                >
                  <span className="w-8 text-right text-sm tabular-nums text-subtle">
                    {ep.label}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold">{ep.title}</span>
                    {p && p.duration > 0 && p.time < p.duration * 0.95 ? (
                      <span className="mt-2 block h-[5px] w-full max-w-48 overflow-hidden rounded-full bg-fill-hover">
                        <span
                          className="block h-full bg-accent"
                          style={{ width: `${Math.min(100, (p.time / p.duration) * 100)}%` }}
                        />
                      </span>
                    ) : null}
                  </span>
                  {isLast ? (
                    <span className="rounded-full bg-accent px-2.5 py-0.5 text-[12px] font-semibold text-accent-fg">
                      En cours
                    </span>
                  ) : isSeen ? (
                    <Check className="size-5 text-success" aria-label="Vu" />
                  ) : null}
                </Link>
                {hydrated && anime.data ? (
                  <button
                    type="button"
                    aria-label={
                      isSeen
                        ? `Revoir à partir de l’épisode ${ep.label}`
                        : `Marquer vu jusqu’à l’épisode ${ep.label}`
                    }
                    title={isSeen ? "Revoir à partir d’ici" : "Marquer vu jusqu’ici"}
                    onClick={() => {
                      // Vu jusqu'ici : le repère passe à l'épisode suivant. Revoir : il revient sur celui-ci.
                      const target = isSeen ? ep : list[i + 1];
                      if (!target) return;
                      moveCursor({
                        episodeId: target.id,
                        slug,
                        animeTitle: anime.data.title,
                        image: anime.data.image,
                        label: target.label,
                        lang,
                      });
                    }}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-fill hover:text-fg"
                  >
                    {isSeen ? <RotateCcw className="size-5" /> : <Check className="size-5" />}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
