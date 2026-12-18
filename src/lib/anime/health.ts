export type HealthStatus = "ok" | "degraded" | "down";

export interface HealthCheck {
  id: string;
  label: string;
  /** Un contrôle « core » en échec met le site en panne (sinon : dégradé). */
  core: boolean;
  ok: boolean;
  /** Réussi mais à surveiller : met le site en « dégradé ». */
  warn?: boolean;
  ms: number;
  detail: string;
}

export interface HealthReport {
  at: number;
  status: HealthStatus;
  checks: HealthCheck[];
}

/** Durée de validité d'un rapport (serveur) et cadence de relecture (client). */
export const HEALTH_TTL_MS = 10 * 60_000;

export const STATUS: Record<HealthStatus, { label: string; icon: string; tone: "ok" | "warn" }> = {
  ok: { label: "Tout fonctionne", icon: "✓", tone: "ok" },
  degraded: { label: "Service dégradé", icon: "!", tone: "warn" },
  down: { label: "Source indisponible", icon: "✗", tone: "warn" },
};
