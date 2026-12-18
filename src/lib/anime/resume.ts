import { parseEpisodeId } from "./format";
import { continueWatching, type ReadingProgress, type WatchProgress } from "./library-store";
import { langLabel } from "./lang";

/** Ce que l'accueil, la bibliothèque et la barre de reprise savent relancer : un épisode ou un chapitre. */
export interface ResumeItem {
  key: string;
  kind: "episode" | "scan";
  slug: string;
  title: string;
  image: string;
  /** Ex. « Épisode 5 » ou « Chapitre 12 ». */
  caption: string;
  /** Légende avec la langue pour un épisode. */
  meta: string;
  /** Avancement 0..1 dans l'épisode, 0 si inconnu. */
  ratio: number;
  /** Numéro atteint dans la saison. */
  index: number;
  /** Saison : sans la langue pour les épisodes, base du livre pour les scans. */
  base: string;
  updatedAt: number;
  episodeId?: string;
  lang?: WatchProgress["lang"];
}

const fromEpisode = (p: WatchProgress): ResumeItem => {
  const parsed = parseEpisodeId(p.episodeId);
  return {
    key: p.episodeId,
    kind: "episode",
    slug: p.slug,
    title: p.animeTitle,
    image: p.image,
    caption: `Épisode ${p.label}`,
    meta: `Épisode ${p.label} · ${langLabel(p.lang)}`,
    ratio: p.duration > 0 ? Math.min(1, p.time / p.duration) : 0,
    index: parsed?.index ?? 0,
    base: parsed?.base ?? "",
    updatedAt: p.updatedAt,
    episodeId: p.episodeId,
    lang: p.lang,
  };
};

const fromScan = (r: ReadingProgress): ResumeItem => ({
  key: `scan:${r.slug}|${r.base}`,
  kind: "scan",
  slug: r.slug,
  title: r.animeTitle,
  image: r.image,
  caption: `Chapitre ${r.chapter}`,
  meta: `Chapitre ${r.chapter} · Scan`,
  ratio: 0,
  index: r.chapter,
  base: r.base,
  updatedAt: r.updatedAt,
});

/** Épisodes et chapitres à reprendre, du plus récent au plus ancien. */
export function resumeItems(
  progress: Record<string, WatchProgress>,
  reading: Record<string, ReadingProgress>,
): ResumeItem[] {
  return [
    ...continueWatching(progress).map(fromEpisode),
    ...Object.values(reading).map(fromScan),
  ].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Destination du lecteur qui convient : vidéo pour un épisode, planches pour un chapitre. */
export function resumeTarget(item: ResumeItem) {
  return item.kind === "scan"
    ? ({ to: "/read", search: { slug: item.slug, base: item.base, chapter: item.index } } as const)
    : ({ to: "/watch", search: { id: item.episodeId ?? "", lang: item.lang ?? "sub" } } as const);
}
