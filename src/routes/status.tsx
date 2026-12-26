import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchHealth } from "@/lib/anime/functions";
import { HEALTH_TTL_MS, STATUS } from "@/lib/anime/health";

export const Route = createFileRoute("/status")({ component: StatusPage });

function StatusPage() {
  const health = useQuery({
    queryKey: ["health", true],
    queryFn: () => fetchHealth({ data: { wait: true } }),
    staleTime: HEALTH_TTL_MS,
  });
  const report = health.data;

  return (
    <div className="mx-auto w-full max-w-2xl px-5 pt-6">
      <h1 className="display-title">État du service</h1>
      <p className="text-muted mt-1 text-sm">
        Contrôles en direct des sources (anime-sama, Sushiscan, Manga-Scantrad, Poseidon Scans et
        AnimoFlix) et d&apos;AniList. Le site dépend de scraping : si une source casse, ça se voit
        ici.
      </p>

      {health.isPending ? (
        <div className="mt-6 space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : !report ? (
        <p className="mt-6 text-sm">Impossible de lire l&apos;état du service.</p>
      ) : (
        <>
          <p
            className="mt-6 text-lg font-medium"
            data-tone={STATUS[report.status].tone}
            role="status"
          >
            {STATUS[report.status].icon} {STATUS[report.status].label}
          </p>
          <ul className="bg-elevated mt-3 divide-y divide-white/10 rounded-xl">
            {report.checks.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <span>
                  <span className="mr-2" aria-hidden>
                    {!c.ok ? "✗" : c.warn ? "!" : "✓"}
                  </span>
                  <span className="sr-only">
                    {!c.ok ? "Échec : " : c.warn ? "À surveiller : " : "Réussi : "}
                  </span>
                  {c.label}
                </span>
                <span className="text-muted text-right">
                  {c.detail} · {c.ms} ms
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted mt-3 text-xs">
            Vérifié à {new Date(report.at).toLocaleTimeString("fr-FR")} (mis en cache{" "}
            {HEALTH_TTL_MS / 60_000} min).
          </p>
        </>
      )}
      <Button className="mt-4" onClick={() => void health.refetch()} disabled={health.isFetching}>
        {health.isFetching ? "Vérification…" : "Revérifier"}
      </Button>
    </div>
  );
}
