import { parseEpisodeId } from "./format";
import type { ReadingProgress, WatchProgress } from "./library-store";

/** Plus grand numéro d'épisode ouvert pour une saison : tout ce qui précède est considéré comme vu. */
export function seenIndex(
  progress: Record<string, WatchProgress>,
  slug: string,
  base: string,
): number {
  let max = 0;
  for (const p of Object.values(progress)) {
    const parsed = parseEpisodeId(p.episodeId);
    if (parsed && parsed.slug === slug && parsed.base === base) max = Math.max(max, parsed.index);
  }
  return max;
}

/** Slugs déjà suivis : favoris, épisodes ouverts et scans lus. */
export function followedSlugs(
  favorites: Record<string, unknown>,
  progress: Record<string, WatchProgress>,
  reading: Record<string, ReadingProgress>,
): Set<string> {
  const set = new Set(Object.keys(favorites));
  for (const p of Object.values(progress)) set.add(p.slug);
  for (const r of Object.values(reading)) set.add(r.slug);
  return set;
}

const WEEK = 7 * 24 * 3600 * 1000;

/** Résumé des sept derniers jours à partir de l'historique de vidéos et de scans. */
export function weekRecap(
  progress: Record<string, WatchProgress>,
  reading: Record<string, ReadingProgress>,
  now = Date.now(),
) {
  const episodes = Object.values(progress).filter((p) => now - p.updatedAt < WEEK);
  const chapters = Object.values(reading).filter((r) => now - r.updatedAt < WEEK);
  const bySlug = new Map<string, { title: string; count: number }>();
  for (const { slug, animeTitle } of [
    ...episodes.map((p) => ({ slug: p.slug, animeTitle: p.animeTitle })),
    ...chapters,
  ]) {
    const entry = bySlug.get(slug) ?? { title: animeTitle, count: 0 };
    entry.count++;
    bySlug.set(slug, entry);
  }
  const top = [...bySlug.values()].sort((a, b) => b.count - a.count)[0];
  return { episodes: episodes.length, chapters: chapters.length, series: bySlug.size, top };
}
