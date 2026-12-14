import { useEffect, useRef } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SITE } from "@/lib/anime/site";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchScans } from "@/lib/anime/functions";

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
    <div className="pb-16">
      <div ref={top} className="px-[var(--gutter)] pt-6 pb-4">
        <Link
          to="/anime/$slug"
          params={{ slug }}
          search={{ season: base }}
          className="text-sm text-muted transition-colors hover:text-fg"
        >
          {book.data?.name ?? "Retour à la fiche"}
        </Link>
        <h1 className="mt-1 text-[28px]">Chapitre {chapter}</h1>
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
                loading={i < 2 ? "eager" : "lazy"}
                decoding="async"
                referrerPolicy="no-referrer"
                className="block h-auto w-full min-h-[40vh] bg-surface"
              />
            ))
          : null}
      </div>

      <Nav prev={prev?.number} next={next?.number} go={go} />
    </div>
  );
}

function Nav({ prev, next, go }: { prev?: number; next?: number; go: (chapter: number) => void }) {
  return (
    <div className="mx-auto flex max-w-[900px] items-center justify-between gap-3 px-4 py-4">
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
