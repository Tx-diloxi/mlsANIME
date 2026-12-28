import { posterTitleSize } from "@/lib/title-size";
import { imageUrl } from "@/lib/image-url";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, Heart, RotateCcw, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LampionLoading } from "@/components/empty-state";
import { fetchAnime, fetchAnimeLogo, fetchEpisodes, fetchScans } from "@/lib/anime/functions";
import { readingKey, useLibraryStore, type WatchProgress } from "@/lib/anime/library-store";
import { parseEpisodeId } from "@/lib/anime/format";
import { seenIndex } from "@/lib/anime/progress";
import { LangToggle } from "@/components/lang-toggle";
import { langLabel, useEpisodeLang } from "@/lib/anime/lang";
import { cn } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";
import { StatusPicker } from "@/components/status-picker";
import { Chip } from "@/components/ui/chip";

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

  // Si la résolution TMDB a échoué au chargement de la fiche, on retente une fois.
  const logoFallback = useQuery({
    queryKey: ["anime-logo", anime.data?.title],
    queryFn: () => fetchAnimeLogo({ data: { title: anime.data?.title ?? "" } }),
    enabled: Boolean(anime.data?.title) && !anime.data?.logo,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const logo = anime.data?.logo ?? logoFallback.data ?? undefined;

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

  const { lang, list, available } = useEpisodeLang(episodes.data);
  const setLang = useLibraryStore((s) => s.setLang);
  const favorite = useLibraryStore((s) => Boolean(s.favorites[slug]));
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const progress = useLibraryStore((s) => s.progress);
  const reading = useLibraryStore((s) => s.reading);
  const moveCursor = useLibraryStore((s) => s.moveCursor);

  const hydrated = useHydrated();
  const [expanded, setExpanded] = useState(false);

  if (anime.isLoading) {
    return (
      <div className="space-y-4 px-[var(--gutter)] py-8">
        <LampionLoading text="Lampion ouvre la fiche…" />
        <Skeleton className="h-64 w-full rounded-card" />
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
      <div
        data-bleed
        className="relative isolate flex min-h-[78svh] flex-col justify-end overflow-hidden max-md:-mt-[calc(var(--nav-h)+env(safe-area-inset-top))]"
      >
        <img
          src={imageUrl(data.banner)}
          alt=""
          referrerPolicy="no-referrer"
          className={cn(
            "absolute inset-0 -z-20 size-full object-cover",
            // Une vraie bannière reste nette ; une affiche portrait est floutée pour servir de fond.
            data.banner !== data.image
              ? "object-top opacity-90"
              : "scale-110 opacity-60 blur-[6px]",
          )}
        />
        <div className="absolute inset-0 -z-10 poster-scrim" />

        <div className="grid items-end gap-8 px-[var(--gutter)] pt-28 pb-10 md:grid-cols-[minmax(0,1fr)_minmax(300px,460px)] md:gap-16 md:pb-14">
          {logo ? (
            <>
              <h1 className="sr-only">{data.title}</h1>
              <img
                src={logo}
                alt=""
                referrerPolicy="no-referrer"
                className="max-h-[clamp(72px,10vw,160px)] max-w-full object-contain object-left drop-shadow-[0_8px_32px_rgba(0,0,0,0.8)]"
              />
            </>
          ) : (
            <h1 className={cn("display-title text-white", posterTitleSize(data.title))}>
              {data.title}
            </h1>
          )}
          <div className="min-w-0">
            <p
              className={cn(
                "max-w-2xl text-[15px] leading-relaxed text-white/85",
                !expanded && "line-clamp-4",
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
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {scanTarget?.chapter != null && season ? (
                <Button asChild>
                  <Link
                    to="/read"
                    search={{ slug, base: season.base, chapter: scanTarget.chapter }}
                  >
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
                variant={hydrated && favorite ? "accent" : "subtle"}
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
              <LangToggle lang={lang} onChange={setLang} available={available} />
            </div>
            {hydrated && favorite ? (
              <div className="mt-3">
                <StatusPicker slug={slug} />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="px-[var(--gutter)] py-8">
        {seasons.length > 1 ? (
          <div className="mb-5 flex flex-wrap gap-2">
            {seasons.map((s) => (
              <Chip
                key={s.base}
                active={s.base === season?.base}
                onClick={() => void navigate({ search: { season: s.base }, replace: true })}
              >
                {s.label}
              </Chip>
            ))}
          </div>
        ) : null}

        {!seasons.length ? (
          <p className="text-sm text-muted">Aucun épisode publié pour le moment</p>
        ) : null}
        {!isScan && episodes.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-[76px] w-full rounded-card" />
            ))}
          </div>
        ) : null}
        {!isScan && episodes.data && !list.length ? (
          <p className="text-sm text-muted">Aucun épisode en {langLabel(lang)} pour cette saison</p>
        ) : null}

        {isScan ? (
          <div>
            {scans.isLoading ? <Skeleton className="h-40 w-full rounded-card" /> : null}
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
                  className="chip px-0 tabular-nums"
                  data-tone={
                    read?.chapter === c.number
                      ? "scan"
                      : read && c.number < read.max
                        ? "seen"
                        : undefined
                  }
                >
                  {c.number}
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <ul
          className={cn(
            "grid grid-cols-[minmax(0,1fr)] border-t border-border md:grid-cols-2 md:gap-x-12",
            isScan && "hidden",
          )}
        >
          {list.map((ep, i) => {
            const p = hydrated ? progress[ep.id] : undefined;
            const isSeen = hydrated && (parseEpisodeId(ep.id)?.index ?? 0) < seen;
            const isLast = hydrated && last?.episodeId === ep.id;
            return (
              <li key={ep.id} className="flex items-center border-b border-border pr-2">
                <Link
                  to="/watch"
                  search={{ id: ep.id, lang }}
                  className="flex min-h-[84px] min-w-0 flex-1 items-center gap-5 py-2 transition-colors hover:bg-fill-soft active:bg-fill"
                >
                  <span className="w-[3ch] text-right text-[2rem] leading-none font-semibold tabular-nums text-subtle [font-stretch:78%] [font-family:var(--font-display)]">
                    {ep.label}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-medium">{ep.title}</span>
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
                    <span className="rounded-full bg-accent px-2.5 py-0.5 text-[12px] font-medium text-accent-fg">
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
