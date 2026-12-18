import type { ReadingProgress, SeriesStatus, WatchProgress } from "./library-store";
import type { AnimeCard } from "./types";

const APP = "mlsanime";

export interface Backup {
  favorites: Record<string, AnimeCard>;
  progress: Record<string, WatchProgress>;
  reading: Record<string, ReadingProgress>;
  statuses?: Record<string, SeriesStatus>;
}

/** Contenu du fichier de sauvegarde mlsANIME. */
export function buildBackup(state: Backup): string {
  return JSON.stringify(
    {
      _app: APP,
      _version: 1,
      _exportedAt: new Date().toISOString(),
      favorites: state.favorites,
      progress: state.progress,
      reading: state.reading,
      statuses: state.statuses ?? {},
    },
    null,
    2,
  );
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Lit une sauvegarde mlsANIME ; renvoie null si le fichier est d'un autre format. */
export function parseBackup(json: string): Backup | null {
  let root: unknown;
  try {
    root = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(root) || root._app !== APP) return null;
  return {
    favorites: (isRecord(root.favorites) ? root.favorites : {}) as Backup["favorites"],
    progress: (isRecord(root.progress) ? root.progress : {}) as Backup["progress"],
    reading: (isRecord(root.reading) ? root.reading : {}) as Backup["reading"],
    statuses: (isRecord(root.statuses) ? root.statuses : {}) as Backup["statuses"],
  };
}
