import { useState } from "react";
import { X } from "lucide-react";
import { Lampion } from "@/components/lampion";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { fetchHealth } from "@/lib/anime/functions";
import { HEALTH_TTL_MS } from "@/lib/anime/health";

/** Bandeau discret quand la source est dégradée ou en panne ; rien du tout si tout va bien. */
export function HealthBanner() {
  // Fermé pour la session (onglet) : revient au prochain lancement ou si l'état change.
  const [closed, setClosed] = useState<string | null>(() =>
    typeof window === "undefined" ? null : window.sessionStorage.getItem("health-closed"),
  );
  const health = useQuery({
    queryKey: ["health", false],
    queryFn: () => fetchHealth({ data: { wait: false } }),
    staleTime: HEALTH_TTL_MS,
    // Tant que le serveur n'a pas encore de rapport (démarrage à froid), on redemande vite.
    refetchInterval: (query) => (query.state.data ? HEALTH_TTL_MS : 15_000),
    retry: false,
  });
  const status = health.data?.status;
  if (!status || status === "ok" || closed === status) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[calc(var(--dock-h)+8px)] z-30 mx-auto flex w-auto max-w-md items-center justify-center gap-2 rounded-2xl bg-elevated px-4 py-2.5 text-center text-sm text-muted shadow-[var(--shadow-border)] md:bottom-6 md:max-w-xl"
    >
      {status === "down" ? (
        <Lampion
          pose="sad"
          label="Lampion, triste"
          className="h-9 w-auto shrink-0 overflow-visible"
        />
      ) : null}
      <p className="min-w-0 flex-1">
        {status === "down"
          ? "La source anime-sama est momentanément indisponible."
          : "Certaines sources ou lecteurs sont momentanément indisponibles."}{" "}
        <Link to="/status" className="underline">
          Détails
        </Link>
      </p>
      <button
        type="button"
        aria-label="Fermer"
        onClick={() => {
          window.sessionStorage.setItem("health-closed", status);
          setClosed(status);
        }}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-fg/10"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
