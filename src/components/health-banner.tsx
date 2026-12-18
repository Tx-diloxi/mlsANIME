import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { fetchHealth } from "@/lib/anime/functions";
import { HEALTH_TTL_MS } from "@/lib/anime/health";

/** Bandeau discret quand la source est dégradée ou en panne ; rien du tout si tout va bien. */
export function HealthBanner() {
  const health = useQuery({
    queryKey: ["health", false],
    queryFn: () => fetchHealth({ data: { wait: false } }),
    staleTime: HEALTH_TTL_MS,
    // Tant que le serveur n'a pas encore de rapport (démarrage à froid), on redemande vite.
    refetchInterval: (query) => (query.state.data ? HEALTH_TTL_MS : 15_000),
    retry: false,
  });
  const status = health.data?.status;
  if (!status || status === "ok") return null;
  return (
    <div
      role="status"
      className="bg-elevated text-muted px-4 py-2 text-center text-sm max-md:text-xs"
    >
      {status === "down"
        ? "La source des vidéos est momentanément indisponible."
        : "Certains lecteurs sont momentanément indisponibles."}{" "}
      <Link to="/status" className="underline">
        Détails
      </Link>
    </div>
  );
}
