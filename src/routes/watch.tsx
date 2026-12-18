import { Chip } from "@/components/ui/chip";
import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LangToggle } from "@/components/lang-toggle";
import { hasBothLangs, pickLang } from "@/lib/anime/lang";
import { VideoPlayer } from "@/components/video-player";
import { fetchAnime, fetchEpisodes, fetchStreams } from "@/lib/anime/functions";
import { parseEpisodeId } from "@/lib/anime/format";
import { useLibraryStore } from "@/lib/anime/library-store";
import { seenIndex } from "@/lib/anime/progress";
import { cn } from "@/lib/utils";
import type { Lang } from "@/lib/anime/types";

export const Route = createFileRoute("/watch")({
  validateSearch: (search: Record<string, unknown>) => ({
    id: typeof search.id === "string" ? search.id : "",
    lang: (search.lang === "dub" ? "dub" : "sub") as Lang,
  }),
  component: WatchPage,
});

function WatchPage() {
  const { id, lang: requestedLang } = Route.useSearch();
  const navigate = useNavigate();
  const parsed = useMemo(() => parseEpisodeId(id), [id]);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [pick, setPick] = useState(0);

  const anime = useQuery({
    queryKey: ["anime", parsed?.slug],
    queryFn: () => fetchAnime({ data: { slug: parsed!.slug } }),
    enabled: Boolean(parsed),
  });
  const episodes = useQuery({
    queryKey: ["episodes", parsed?.slug, parsed?.base],
    queryFn: () => fetchEpisodes({ data: { slug: parsed!.slug, base: parsed!.base } }),
    enabled: Boolean(parsed),
  });
  // Langue demandée, ou l'autre si la saison n'existe pas dans celle-là (lien ancien, préférence VF…).
  const lang = pickLang(requestedLang, episodes.data);
  const streams = useQuery({
    queryKey: ["streams", id, lang, attempt],
    queryFn: () => fetchStreams({ data: { id, lang } }),
    enabled: Boolean(parsed) && !episodes.isPending,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  const sources = streams.data ?? [];
  const active = sources[pick];

  // Les sources arrivent : on reprend celle qui avait servi la dernière fois pour cet anime.
  useEffect(() => {
    if (!parsed || !streams.data?.length) return;
    const host = useLibraryStore.getState().sources[parsed.slug];
    const preferred = streams.data.findIndex((src) => src.host === host);
    if (preferred > 0) setPick(preferred);
  }, [streams.data, parsed]);

  useEffect(() => {
    setCountdown(false);
    setPick(0);
    setPlayerError(null);
  }, [id, lang, attempt]);

  const saveProgress = useLibraryStore((s) => s.saveProgress);
  const saved = useLibraryStore((s) => s.progress[id]);
  const setLang = useLibraryStore((s) => s.setLang);
  const markStarted = useLibraryStore((s) => s.markStarted);
  const rememberSource = useLibraryStore((s) => s.rememberSource);
  const seen = useLibraryStore((s) =>
    parsed ? seenIndex(s.progress, parsed.slug, parsed.base) : 0,
  );
  const [countdown, setCountdown] = useState(false);

  const list = useMemo(
    () => (episodes.data ?? []).filter((e) => (lang === "dub" ? e.dub : e.sub)),
    [episodes.data, lang],
  );
  const position = list.findIndex((e) => e.id === id);
  const current = position >= 0 ? list[position] : episodes.data?.find((e) => e.id === id);
  const prev = position > 0 ? list[position - 1] : undefined;
  const next = position >= 0 ? list[position + 1] : undefined;

  const goTo = (episodeId: string) =>
    void navigate({ to: "/watch", search: { id: episodeId, lang } });

  // Ouvrir un épisode suffit à le noter : les lecteurs intégrés ne donnent pas de position.
  const seriesTitle = anime.data?.title;
  const seriesImage = anime.data?.image ?? "";
  const episodeLabel = current?.label;
  useEffect(() => {
    if (!parsed || !seriesTitle || !episodeLabel) return;
    markStarted({
      episodeId: id,
      slug: parsed.slug,
      animeTitle: seriesTitle,
      image: seriesImage,
      label: episodeLabel,
      lang,
    });
  }, [id, lang, parsed, seriesTitle, seriesImage, episodeLabel, markStarted]);

  if (!parsed) {
    return (
      <div className="px-[var(--gutter)] py-8">
        <p className="font-medium">Épisode invalide</p>
        <Button asChild className="mt-4">
          <Link to="/">Retour à l’accueil</Link>
        </Button>
      </div>
    );
  }

  const title = anime.data?.title ?? "Chargement…";
  const label = current?.label ?? String(parsed.index);

  return (
    <div className="px-[var(--gutter)] pt-6 pb-12 max-md:px-0 max-md:pt-0">
      <div className="mx-auto w-full max-w-[max(640px,calc((100dvh-200px)*16/9))]">
        {streams.isLoading ? (
          <div className="flex aspect-video w-full items-center justify-center rounded-panel bg-black max-md:rounded-none">
            <p className="text-sm text-muted">Recherche d’une source vidéo…</p>
          </div>
        ) : null}

        {active && !playerError ? (
          <VideoPlayer
            key={active.url}
            source={active}
            startAt={saved?.time ?? 0}
            onProgress={(time, duration) => {
              if (!Number.isFinite(duration) || duration <= 0) return;
              saveProgress({
                episodeId: id,
                slug: parsed.slug,
                animeTitle: title,
                image: anime.data?.image ?? "",
                label,
                lang,
                time,
                duration,
                updatedAt: Date.now(),
              });
            }}
            onEnded={() => {
              if (next) setCountdown(true);
            }}
            onError={(message) => {
              // Un lecteur en échec : on bascule sur le suivant avant d'abandonner.
              if (pick < sources.length - 1) setPick(pick + 1);
              else setPlayerError(message);
            }}
          />
        ) : null}

        {streams.isError || (streams.isSuccess && !sources.length) || playerError ? (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-panel bg-surface px-6 text-center max-md:rounded-none">
            <TriangleAlert className="size-8 text-accent" />
            <p className="font-medium">Aucune source ne répond pour cet épisode</p>
            <p className="max-w-md text-sm text-muted">
              {playerError ??
                "Les lecteurs d’Anime-Sama sont indisponibles ou ont changé. Réessaie, ou essaie l’autre langue."}
            </p>
            <Button
              variant="subtle"
              onClick={() => {
                setPlayerError(null);
                setAttempt((n) => n + 1);
              }}
            >
              Réessayer
            </Button>
          </div>
        ) : null}

        {countdown && next ? (
          <UpNext key={id} onGo={() => goTo(next.id)} onCancel={() => setCountdown(false)} />
        ) : null}

        <div className="px-4 py-5 md:px-0">
          <p className="text-[14px] font-medium text-muted">{active?.host ?? " "}</p>
          {sources.length > 1 ? (
            <label className="mt-2 flex max-w-full items-center gap-2 text-[14px] text-muted">
              Source
              <select
                value={pick}
                onChange={(event) => {
                  setPlayerError(null);
                  const chosen = Number(event.target.value);
                  setPick(chosen);
                  rememberSource(parsed.slug, sources[chosen].host);
                }}
                className="h-11 min-w-0 max-w-full flex-1 truncate rounded-full bg-fill px-4 text-[14px] font-semibold text-fg outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
              >
                {sources.map((src, i) => (
                  <option key={src.url} value={i}>
                    {i + 1} sur {sources.length} · {src.host}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <h1 className="mt-1 text-[34px]">
            <Link
              to="/anime/$slug"
              params={{ slug: parsed.slug }}
              search={{ season: "" }}
              className="transition-colors hover:text-accent"
            >
              {title}
            </Link>
          </h1>
          <p className="mt-1 text-[15px] font-semibold text-accent">Épisode {label}</p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="subtle" disabled={!prev} onClick={() => prev && goTo(prev.id)}>
              <ChevronLeft className="size-5" />
              Précédent
            </Button>
            <Button variant="default" disabled={!next} onClick={() => next && goTo(next.id)}>
              Suivant
              <ChevronRight className="size-5" />
            </Button>
            {hasBothLangs(episodes.data) ? (
              <LangToggle
                lang={lang}
                onChange={(l) => {
                  setLang(l);
                  setPlayerError(null);
                  void navigate({ to: "/watch", search: { id, lang: l } });
                }}
              />
            ) : null}
          </div>
        </div>

        {episodes.isLoading ? <Skeleton className="mx-4 h-40 rounded-card md:mx-0" /> : null}
        {list.length > 1 ? (
          <div className="px-4 pb-8 md:px-0">
            <h2 className="mb-3 text-[24px]">Épisodes</h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(56px,1fr))] gap-2">
              {list.map((ep) => {
                const isSeen = (parseEpisodeId(ep.id)?.index ?? 0) < seen;
                return (
                  <Chip
                    key={ep.id}
                    asChild
                    aria-current={ep.id === id ? "true" : undefined}
                    className={cn(
                      "px-0",
                      ep.id === id
                        ? "bg-accent text-accent-fg hover:bg-accent-hover"
                        : isSeen && "bg-success/15 text-success hover:bg-success/25",
                    )}
                  >
                    <Link to="/watch" search={{ id: ep.id, lang }}>
                      {isSeen && ep.id !== id ? <Check className="size-3.5 shrink-0" /> : null}
                      {ep.label}
                    </Link>
                  </Chip>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Compte à rebours avant l'épisode suivant ; la clé sur l'épisode le remet à zéro. */
function UpNext({ onGo, onCancel }: { onGo: () => void; onCancel: () => void }) {
  const [left, setLeft] = useState(10);
  const go = useRef(onGo);
  go.current = onGo;
  useEffect(() => {
    if (left <= 0) return go.current();
    const timer = window.setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left]);
  return (
    <div className="glass mx-4 mt-4 flex items-center justify-between gap-3 rounded-full py-2 pr-2 pl-6 md:mx-0">
      <p className="text-[14px]">
        Épisode suivant dans <span className="tabular-nums">{left}</span> s
      </p>
      <Button variant="subtle" onClick={onCancel}>
        Annuler
      </Button>
    </div>
  );
}
