import { parseEpisodeId } from "./format";
import type { WatchProgress } from "./library-store";

export type EpisodeState = "seen" | "current" | "todo";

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

export function episodeState(index: number, seen: number): EpisodeState {
  return index < seen ? "seen" : index === seen ? "current" : "todo";
}

const WEEK = 7 * 24 * 3600 * 1000;

/** Résumé des sept derniers jours à partir de l'historique. */
export function weekRecap(progress: Record<string, WatchProgress>, now = Date.now()) {
  const recent = Object.values(progress).filter((p) => now - p.updatedAt < WEEK);
  const bySlug = new Map<string, { title: string; count: number }>();
  for (const p of recent) {
    const entry = bySlug.get(p.slug) ?? { title: p.animeTitle, count: 0 };
    entry.count++;
    bySlug.set(p.slug, entry);
  }
  const top = [...bySlug.values()].sort((a, b) => b.count - a.count)[0];
  return { episodes: recent.length, series: bySlug.size, top };
}
