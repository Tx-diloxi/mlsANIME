import {
  ANILIST_URL,
  clearSourceCache,
  getAnimeDetails,
  getCataloguePage,
  getEpisodes,
  getHome,
  getPlanning,
  resolveStreams,
} from "./anime-sama.server";
import { getToonakiHome, getToonakiSeries } from "./toonaki.server";
import { plural } from "@/lib/utils";
import { HEALTH_TTL_MS, type HealthCheck, type HealthReport, type HealthStatus } from "./health";

// Contrôles de santé de la source : mêmes invariants pour /status, /api/health, le bandeau
// et `npm run test:contract`. Ils font quelques requêtes réelles vers la source : à n'appeler
// que via le cache de `getHealth` ou à la demande.

/** Série stable, présente depuis longtemps au catalogue. */
const PROBE_SLUG = "one-piece";

/** `string` : réussi. `{ warn }` : réussi mais à surveiller (service dégradé). */
type Outcome = string | { warn: string };
type Probe = { id: string; label: string; core: boolean; run: () => Promise<Outcome> };

class Invariant extends Error {}
function expect(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Invariant(message);
}

/** Premier épisode de la première saison anime de la série de test (relit le cache de la fiche). */
async function firstEpisode() {
  const anime = await getAnimeDetails(PROBE_SLUG);
  const season = anime.seasons.find((s) => s.kind === "anime");
  expect(season, "aucune saison anime");
  const episodes = await getEpisodes(PROBE_SLUG, season.base);
  expect(episodes.length > 0, "aucun épisode");
  return { episodes, first: episodes[0] };
}

// Chaque contrôle est autonome : on peut les réordonner ou en retirer sans casser les autres.
const PROBES: Probe[] = [
  {
    id: "home",
    label: "Accueil",
    core: true,
    run: async () => {
      const sections = await getHome();
      const trending = sections.find((s) => s.id === "trending");
      expect(trending && trending.items.length > 0, "aucune carte « Tendances »");
      return plural(trending.items.length, "carte");
    },
  },
  {
    id: "catalogue",
    label: "Catalogue",
    core: true,
    run: async () => {
      const page = await getCataloguePage(1);
      expect(page.items.length > 0, "catalogue vide");
      expect(
        page.items.every((c) => c.slug && c.title && c.image),
        "carte incomplète (slug, titre ou image)",
      );
      return plural(page.items.length, "carte");
    },
  },
  {
    id: "anime",
    label: "Fiche d'un anime",
    core: true,
    run: async () => {
      const anime = await getAnimeDetails(PROBE_SLUG);
      expect(anime.title, "titre manquant");
      expect(
        anime.seasons.some((s) => s.kind === "anime"),
        "aucune saison anime",
      );
      return plural(anime.seasons.length, "saison");
    },
  },
  {
    id: "episodes",
    label: "Épisodes",
    core: true,
    run: async () => plural((await firstEpisode()).episodes.length, "épisode"),
  },
  {
    id: "streams",
    label: "Lecteurs vidéo",
    core: true,
    run: async () => {
      const { first } = await firstEpisode();
      const sources = await resolveStreams(first.id, "sub");
      expect(sources.length > 0, "aucun lecteur pour l'épisode");
      const direct = sources.filter((s) => s.kind !== "iframe").length;
      const detail = `${plural(direct, "flux direct")}, ${plural(sources.length - direct, "intégré")}`;
      // Sans flux direct, les iframes restent jouables : dégradé, pas en panne.
      return direct > 0 ? detail : { warn: detail };
    },
  },
  {
    id: "planning",
    label: "Planning",
    core: false,
    run: async () => {
      const days = await getPlanning();
      expect(days.length > 0, "planning vide");
      expect(
        days.some((d) => d.items.length > 0),
        "aucune sortie au planning",
      );
      return plural(days.length, "jour");
    },
  },
  {
    id: "anilist",
    label: "AniList",
    core: false,
    run: async () => {
      const res = await fetch(ANILIST_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: "{Media(id:1){id}}" }),
        signal: AbortSignal.timeout(5000),
      });
      expect(res.ok, `HTTP ${res.status}`);
      return "joignable";
    },
  },
  {
    id: "toonaki-home",
    label: "Toonaki (nouveautés)",
    core: false,
    run: async () => {
      const sections = await getToonakiHome();
      const count = sections.reduce((n, s) => n + s.items.length, 0);
      expect(count > 0, "aucune vignette Toonaki");
      return plural(count, "vignette");
    },
  },
  {
    id: "toonaki-series",
    label: "Toonaki (fiche)",
    core: false,
    run: async () => {
      const series = await getToonakiSeries("solo-ex-rank-summoner-6934");
      expect(series.title, "titre manquant");
      expect(series.chapters.length > 0, "aucun chapitre");
      return plural(series.chapters.length, "chapitre");
    },
  },
];

export function overall(checks: HealthCheck[]): HealthStatus {
  if (checks.some((c) => !c.ok && c.core)) return "down";
  return checks.some((c) => !c.ok || c.warn) ? "degraded" : "ok";
}

/** Exécute tous les contrôles, un par un, sans jamais lever d'exception. Ignore le cache de la source. */
export async function runChecks(): Promise<HealthCheck[]> {
  clearSourceCache();
  const out: HealthCheck[] = [];
  for (const { run, ...meta } of PROBES) {
    const t0 = Date.now();
    let result: Pick<HealthCheck, "ok" | "warn" | "detail">;
    try {
      const outcome = await run();
      result =
        typeof outcome === "string"
          ? { ok: true, detail: outcome }
          : { ok: true, warn: true, detail: outcome.warn };
    } catch (e) {
      result = { ok: false, detail: e instanceof Error ? e.message : "erreur inconnue" };
    }
    out.push({ ...meta, ...result, ms: Date.now() - t0 });
  }
  return out;
}

let last: HealthReport | null = null;
let running: Promise<HealthReport> | null = null;

function refresh(): Promise<HealthReport> {
  running ??= runChecks()
    .then((checks) => (last = { at: Date.now(), status: overall(checks), checks }))
    .finally(() => {
      running = null;
    });
  return running;
}

/**
 * Rapport de santé, rejoué au plus toutes les 10 minutes.
 * `wait: false` ne bloque jamais : renvoie le dernier rapport (ou null) et rafraîchit en arrière-plan.
 */
export async function getHealth(wait = true): Promise<HealthReport | null> {
  if (last && Date.now() - last.at < HEALTH_TTL_MS) return last;
  if (wait) return refresh();
  void refresh();
  return last;
}
