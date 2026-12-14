import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AnimeCard, Lang } from "./types";

export interface WatchProgress {
  episodeId: string;
  slug: string;
  animeTitle: string;
  image: string;
  label: string;
  lang: Lang;
  time: number;
  duration: number;
  updatedAt: number;
}

/** Lecture de scans : dernier chapitre ouvert et plus grand chapitre atteint, par œuvre et par saison. */
export interface ReadingProgress {
  slug: string;
  base: string;
  animeTitle: string;
  image: string;
  chapter: number;
  /** Planche atteinte dans le chapitre (à partir de 1), pour reprendre au bon endroit. */
  page?: number;
  max: number;
  updatedAt: number;
}

export const readingKey = (slug: string, base: string) => `${slug}|${base}`;

type LibraryState = {
  reading: Record<string, ReadingProgress>;
  markRead: (entry: Omit<ReadingProgress, "max" | "updatedAt" | "page">) => void;
  setReadingPage: (slug: string, base: string, page: number) => void;
  favorites: Record<string, AnimeCard>;
  progress: Record<string, WatchProgress>;
  lang: Lang;
  toggleFavorite: (card: AnimeCard) => void;
  isFavorite: (slug: string) => boolean;
  saveProgress: (entry: WatchProgress) => void;
  /** Note qu'un épisode a été ouvert, même si le lecteur ne donne pas de position (lecteurs intégrés). */
  markStarted: (entry: Omit<WatchProgress, "time" | "duration" | "updatedAt">) => void;
  clearProgress: (episodeId: string) => void;
  setLang: (lang: Lang) => void;
};

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set, get) => ({
      favorites: {},
      progress: {},
      reading: {},
      lang: "sub",
      setReadingPage: (slug, base, page) =>
        set((state) => {
          const key = readingKey(slug, base);
          const known = state.reading[key];
          if (!known || known.page === page) return state;
          return { reading: { ...state.reading, [key]: { ...known, page } } };
        }),
      markRead: (entry) =>
        set((state) => {
          const key = readingKey(entry.slug, entry.base);
          const known = state.reading[key];
          if (known && known.chapter === entry.chapter && known.animeTitle === entry.animeTitle) {
            return state;
          }
          return {
            reading: {
              ...state.reading,
              [key]: {
                ...entry,
                // La planche n'a de sens que dans le chapitre où elle a été notée.
                page: known?.chapter === entry.chapter ? known.page : undefined,
                max: Math.max(known?.max ?? 0, entry.chapter),
                updatedAt: Date.now(),
              },
            },
          };
        }),

      toggleFavorite: (card) => {
        const favorites = { ...get().favorites };
        if (favorites[card.slug]) delete favorites[card.slug];
        else favorites[card.slug] = card;
        set({ favorites });
      },
      isFavorite: (slug) => Boolean(get().favorites[slug]),

      saveProgress: (entry) => {
        const progress = { ...get().progress, [entry.episodeId]: entry };
        // On garde les 200 entrées les plus récentes.
        const keys = Object.keys(progress);
        if (keys.length > 200) {
          keys
            .sort((a, b) => progress[a].updatedAt - progress[b].updatedAt)
            .slice(0, keys.length - 200)
            .forEach((k) => delete progress[k]);
        }
        set({ progress });
      },
      markStarted: (entry) =>
        set((state) => ({
          progress: {
            ...state.progress,
            [entry.episodeId]: {
              ...entry,
              time: state.progress[entry.episodeId]?.time ?? 0,
              duration: state.progress[entry.episodeId]?.duration ?? 0,
              updatedAt: Date.now(),
            },
          },
        })),
      clearProgress: (episodeId) => {
        const progress = { ...get().progress };
        delete progress[episodeId];
        set({ progress });
      },
      setLang: (lang) => set({ lang }),
    }),
    { name: "animeweb.library.v1", skipHydration: true },
  ),
);

/** Un seul épisode « à reprendre » par anime : le plus récent, non terminé. */
export function continueWatching(progress: Record<string, WatchProgress>): WatchProgress[] {
  const latest = new Map<string, WatchProgress>();
  for (const p of Object.values(progress)) {
    const known = latest.get(p.slug);
    if (!known || p.updatedAt > known.updatedAt) latest.set(p.slug, p);
  }
  return [...latest.values()]
    // Sans position (lecteur intégré, import), l'épisode ouvert compte comme « en cours ».
    .filter((p) => p.duration === 0 || (p.time > 10 && p.time < p.duration * 0.95))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
