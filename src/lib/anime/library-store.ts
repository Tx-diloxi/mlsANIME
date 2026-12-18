import { create } from "zustand";
import { persist } from "zustand/middleware";
import { parseEpisodeId } from "./format";
import type { AnimeCard, Lang } from "./types";

export type LangPreference = Lang | "auto";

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

/** Où en est une série du suivi, choisi à la main. */
export type SeriesStatus = "planned" | "watching" | "done" | "dropped";

export const STATUS_LABELS: Record<SeriesStatus, string> = {
  planned: "À voir",
  watching: "En cours",
  done: "Terminé",
  dropped: "Abandonné",
};

export const readingKey = (slug: string, base: string) => `${slug}|${base}`;

/** Les trois collections que le suivi peut modifier, pour pouvoir annuler un retrait. */
export type LibraryData = Pick<LibraryState, "favorites" | "progress" | "reading">;

type LibraryState = {
  /** Dernier lecteur qui a servi pour chaque anime (nom d'hôte). */
  sources: Record<string, string>;
  rememberSource: (slug: string, host: string) => void;
  reading: Record<string, ReadingProgress>;
  markRead: (entry: Omit<ReadingProgress, "max" | "updatedAt" | "page">) => void;
  setReadingPage: (slug: string, base: string, page: number) => void;
  favorites: Record<string, AnimeCard>;
  progress: Record<string, WatchProgress>;
  /** Langue préférée : un choix explicite, ou « auto » tant qu'on n'a pas choisi (VF si elle existe). */
  lang: LangPreference;
  /** Statut choisi par série (absent = aucun). */
  statuses: Record<string, SeriesStatus>;
  setStatus: (slug: string, status: SeriesStatus | undefined) => void;
  /** Vitesse de lecture mémorisée par série. */
  rates: Record<string, number>;
  setRate: (slug: string, rate: number) => void;
  toggleFavorite: (card: AnimeCard) => void;
  isFavorite: (slug: string) => boolean;
  saveProgress: (entry: WatchProgress) => void;
  /** Note qu'un épisode a été ouvert, même si le lecteur ne donne pas de position (lecteurs intégrés). */
  markStarted: (entry: Omit<WatchProgress, "time" | "duration" | "updatedAt">) => void;
  clearProgress: (episodeId: string) => void;
  /** Retire une série du suivi : tous ses épisodes vus, ou sa lecture de scans pour cette saison. */
  removeSeries: (slug: string, base: string, kind: "episode" | "scan") => void;
  /** Déplace le repère de lecture d'une saison : les épisodes à partir de celui-ci redeviennent « à voir ». */
  moveCursor: (entry: Omit<WatchProgress, "time" | "duration" | "updatedAt">) => void;
  setLang: (lang: LangPreference) => void;
};

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set, get) => ({
      favorites: {},
      progress: {},
      reading: {},
      sources: {},
      rememberSource: (slug, host) =>
        set((state) =>
          state.sources[slug] === host ? state : { sources: { ...state.sources, [slug]: host } },
        ),
      lang: "auto",
      statuses: {},
      setStatus: (slug, status) =>
        set((state) => {
          const statuses = { ...state.statuses };
          if (status) statuses[slug] = status;
          else delete statuses[slug];
          return { statuses };
        }),
      rates: {},
      setRate: (slug, rate) =>
        set((state) => {
          if ((state.rates[slug] ?? 1) === rate) return state;
          const rates = { ...state.rates };
          if (rate === 1) delete rates[slug];
          else rates[slug] = rate;
          return { rates };
        }),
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
      moveCursor: (entry) => {
        const target = parseEpisodeId(entry.episodeId);
        const progress = { ...get().progress };
        for (const [key, p] of Object.entries(progress)) {
          const parsed = parseEpisodeId(p.episodeId);
          if (
            parsed &&
            target &&
            parsed.slug === target.slug &&
            parsed.base === target.base &&
            parsed.index >= target.index
          ) {
            delete progress[key];
          }
        }
        progress[entry.episodeId] = { ...entry, time: 0, duration: 0, updatedAt: Date.now() };
        set({ progress });
      },
      clearProgress: (episodeId) => {
        const progress = { ...get().progress };
        delete progress[episodeId];
        set({ progress });
      },
      removeSeries: (slug, base, kind) =>
        set((state) => {
          if (kind === "scan") {
            const reading = { ...state.reading };
            delete reading[readingKey(slug, base)];
            return { reading };
          }
          const progress = Object.fromEntries(
            Object.entries(state.progress).filter(([, p]) => p.slug !== slug),
          );
          return { progress };
        }),
      setLang: (lang) => set({ lang }),
    }),
    {
      name: "animeweb.library.v1",
      skipHydration: true,
      // v2 : « auto » devient possible pour la langue. Un choix déjà enregistré (VOSTFR ou VF) est
      // conservé tel quel : on ne peut pas savoir s'il était délibéré, donc on ne l'écrase pas.
      version: 2,
      migrate: (state) => state as LibraryState,
    },
  ),
);

/** Un seul épisode « à reprendre » par anime : le plus récent, non terminé. */
export function continueWatching(progress: Record<string, WatchProgress>): WatchProgress[] {
  const latest = new Map<string, WatchProgress>();
  for (const p of Object.values(progress)) {
    const known = latest.get(p.slug);
    if (!known || p.updatedAt > known.updatedAt) latest.set(p.slug, p);
  }
  return (
    [...latest.values()]
      // Sans position (lecteur intégré, import), l'épisode ouvert compte comme « en cours ».
      .filter((p) => p.duration === 0 || (p.time > 10 && p.time < p.duration * 0.95))
      .sort((a, b) => b.updatedAt - a.updatedAt)
  );
}
