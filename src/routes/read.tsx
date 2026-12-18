import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  GalleryVertical,
  Maximize2,
  Minimize2,
  Rows3,
} from "lucide-react";
import { SITE } from "@/lib/anime/site";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchAnime, fetchScans } from "@/lib/anime/functions";
import { readingKey, useLibraryStore } from "@/lib/anime/library-store";
import { useSettingsStore } from "@/lib/settings-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/read")({
  validateSearch: (search: Record<string, unknown>) => ({
    slug: typeof search.slug === "string" ? search.slug : "",
    base: typeof search.base === "string" ? search.base : "scan",
    chapter: Number.isInteger(Number(search.chapter)) ? Number(search.chapter) : 1,
  }),
  component: ReadPage,
});

const SCAN_ORIGIN = `${SITE}/s2/scans`;

/** Lecteur de scans : planches en défilement vertical, chapitre précédent et suivant. */
function ReadPage() {
  const { slug, base, chapter } = Route.useSearch();
  const navigate = Route.useNavigate();
  const top = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const markRead = useLibraryStore((s) => s.markRead);
  const setReadingPage = useLibraryStore((s) => s.setReadingPage);
  const mode = useSettingsStore((s) => s.scanMode);
  const setMode = useSettingsStore((s) => s.setScanMode);

  // Planche où tu t'étais arrêté dans ce chapitre, lue une seule fois à l'ouverture.
  const resumePage = useMemo(() => {
    const known = useLibraryStore.getState().reading[readingKey(slug, base)];
    return known?.chapter === chapter ? (known.page ?? 1) : 1;
  }, [slug, base, chapter]);
  const restored = useRef(false);
  const loaded = useRef(new Set<number>());
  useEffect(() => {
    restored.current = false;
    loaded.current = new Set();
  }, [slug, base, chapter]);

  const [page, setPage] = useState(resumePage);
  useEffect(() => setPage(resumePage), [resumePage]);
  const paged = mode === "pages";

  const restoreIfReady = () => {
    if (restored.current) return;
    if (paged) {
      restored.current = true;
      return;
    }
    for (let p = 1; p <= resumePage; p++) if (!loaded.current.has(p)) return;
    restored.current = true;
    if (resumePage > 1) {
      root.current
        ?.querySelector(`img[data-page="${resumePage}"]`)
        ?.scrollIntoView({ block: "start" });
    }
  };

  // Mémorise la planche visible quand on défile (le défilement a lieu dans un conteneur de l'app, d'où la capture).
  useEffect(() => {
    let timer: number | undefined;
    const onScroll = (event: Event) => {
      if (paged || !restored.current || !(event.target instanceof HTMLElement)) return;
      const scroller = event.target;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const top = scroller.getBoundingClientRect().top;
        const images = root.current?.querySelectorAll<HTMLImageElement>("img[data-page]") ?? [];
        for (const img of images) {
          if (img.getBoundingClientRect().bottom > top + 8) {
            setReadingPage(slug, base, Number(img.dataset.page));
            return;
          }
        }
      }, 400);
    };
    document.addEventListener("scroll", onScroll, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("scroll", onScroll, true);
    };
  }, [slug, base, paged, setReadingPage]);

  useEffect(() => {
    if (paged) setReadingPage(slug, base, page);
  }, [paged, page, slug, base, setReadingPage]);

  // Plein écran : on tente l'API native, mais la page couvre l'écran dans tous les cas (iPhone, navigateurs intégrés).
  useEffect(() => {
    const sync = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  // Le plein écran masque la navigation de l'app (barre latérale, barre du bas, header, reprise).
  useEffect(() => {
    if (!fullscreen) return;
    document.documentElement.dataset.immersive = "";
    return () => {
      delete document.documentElement.dataset.immersive;
    };
  }, [fullscreen]);
  const toggleFullscreen = () => {
    if (fullscreen) {
      setFullscreen(false);
      if (document.fullscreenElement) void document.exitFullscreen();
    } else {
      setFullscreen(true);
      void root.current?.requestFullscreen?.().catch(() => undefined);
    }
  };

  const anime = useQuery({
    queryKey: ["anime", slug],
    queryFn: () => fetchAnime({ data: { slug } }),
    enabled: Boolean(slug),
  });
  const animeTitle = anime.data?.title;
  const animeImage = anime.data?.image ?? "";
  useEffect(() => {
    if (slug && animeTitle) {
      markRead({ slug, base, animeTitle, image: animeImage, chapter });
    }
  }, [slug, base, chapter, animeTitle, animeImage, markRead]);

  const book = useQuery({
    queryKey: ["scans", slug, base],
    queryFn: () => fetchScans({ data: { slug, base } }),
    enabled: Boolean(slug),
  });

  const chapters = book.data?.chapters ?? [];
  const index = chapters.findIndex((c) => c.number === chapter);
  const current = chapters[index];
  const prev = index > 0 ? chapters[index - 1] : undefined;
  const next = index >= 0 ? chapters[index + 1] : undefined;

  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, [chapter]);

  const go = (n: number) => void navigate({ search: { slug, base, chapter: n } });
  const pages = current?.pages ?? 0;

  const step = (direction: 1 | -1) => {
    if (paged) {
      const to = page + direction;
      if (to >= 1 && to <= pages) return setPage(to);
    }
    const target = direction === 1 ? next : prev;
    if (target) go(target.number);
  };

  // Clavier : flèches pour tourner la page (ou changer de chapitre en défilement), F pour le plein écran.
  const keys = useRef({ step, toggleFullscreen });
  keys.current = { step, toggleFullscreen };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = event.target;
      if (el instanceof Element && el.closest("input, select, textarea")) return;
      if (event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowRight") keys.current.step(1);
      else if (event.key === "ArrowLeft") keys.current.step(-1);
      else if (event.key.toLowerCase() === "f") keys.current.toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!slug) {
    return (
      <div className="px-[var(--gutter)] py-8">
        <p className="font-medium">Scan introuvable</p>
        <Button asChild className="mt-4">
          <Link to="/">Retour à l’accueil</Link>
        </Button>
      </div>
    );
  }

  return (
    <div
      ref={root}
      className={cn(
        "pb-16",
        fullscreen && "fixed inset-0 z-50 overflow-y-auto bg-bg pt-[env(safe-area-inset-top)]",
      )}
    >
      <div
        ref={top}
        className="scroll-mt-[calc(var(--nav-h)+env(safe-area-inset-top))] px-[var(--gutter)] pt-6 pb-4 md:scroll-mt-0"
      >
        <Link
          to="/anime/$slug"
          params={{ slug }}
          search={{ season: base }}
          className="text-sm text-muted transition-colors hover:text-fg"
        >
          {book.data?.name ?? "Retour à la fiche"}
        </Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
          <h1 className="text-[28px] whitespace-nowrap">Chapitre {chapter}</h1>
          <div className="flex items-center gap-2">
            <Button
              variant="subtle"
              aria-label={paged ? "Passer au défilement vertical" : "Passer en mode page par page"}
              onClick={() => setMode(paged ? "scroll" : "pages")}
            >
              {paged ? <GalleryVertical className="size-5" /> : <Rows3 className="size-5" />}
              <span className="max-sm:hidden">{paged ? "Défilement" : "Page par page"}</span>
            </Button>
            <Button
              variant="subtle"
              aria-label={fullscreen ? "Quitter le plein écran" : "Plein écran"}
              onClick={toggleFullscreen}
            >
              {fullscreen ? <Minimize2 className="size-5" /> : <Maximize2 className="size-5" />}
              <span className="max-sm:hidden">
                {fullscreen ? "Quitter le plein écran" : "Plein écran"}
              </span>
            </Button>
          </div>
        </div>
      </div>

      <Nav prev={prev?.number} next={next?.number} go={go} />

      <div className="mx-auto flex w-full max-w-[900px] flex-col items-center bg-black">
        {book.isLoading ? <Skeleton className="aspect-[2/3] w-full rounded-none" /> : null}
        {book.isError ? <p className="p-8 text-sm text-muted">Scans indisponibles</p> : null}
        {book.data && !current ? (
          <p className="p-8 text-sm text-muted">Chapitre introuvable</p>
        ) : null}
        {current
          ? Array.from({ length: current.pages }, (_, i) => (
              <img
                key={`${chapter}-${i + 1}`}
                src={`${SCAN_ORIGIN}/${encodeURIComponent(book.data!.name)}/${chapter}/${i + 1}.jpg`}
                alt={`Chapitre ${chapter}, page ${i + 1}`}
                data-page={i + 1}
                loading={paged || i < Math.max(2, resumePage) ? "eager" : "lazy"}
                onLoad={() => {
                  loaded.current.add(i + 1);
                  restoreIfReady();
                }}
                onError={() => {
                  loaded.current.add(i + 1);
                  restoreIfReady();
                }}
                decoding="async"
                referrerPolicy="no-referrer"
                onClick={
                  paged
                    ? (event) => {
                        const box = event.currentTarget.getBoundingClientRect();
                        step(event.clientX < box.left + box.width / 2 ? -1 : 1);
                      }
                    : undefined
                }
                className={cn(
                  "block h-auto w-full min-h-[40vh] bg-surface",
                  paged && "cursor-pointer",
                  paged && i + 1 !== page && "hidden",
                )}
              />
            ))
          : null}
      </div>

      {paged && pages ? (
        <p className="py-3 text-center text-[14px] text-muted tabular-nums" aria-live="polite">
          Planche {page} sur {pages}
        </p>
      ) : null}
      <Nav prev={prev?.number} next={next?.number} go={go} />
    </div>
  );
}

function Nav({ prev, next, go }: { prev?: number; next?: number; go: (chapter: number) => void }) {
  return (
    <div className="mx-auto flex max-w-[900px] items-center justify-between gap-3 px-[var(--gutter)] py-4">
      <Button variant="subtle" disabled={prev == null} onClick={() => prev != null && go(prev)}>
        <ChevronLeft className="size-5" />
        Précédent
      </Button>
      <Button variant="accent" disabled={next == null} onClick={() => next != null && go(next)}>
        Suivant
        <ChevronRight className="size-5" />
      </Button>
    </div>
  );
}
