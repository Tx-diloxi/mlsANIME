/** Sources de catalogue reliées au site : anime-sama (historique) et toonaki. */
export const SOURCES = {
  "anime-sama": {
    id: "anime-sama",
    name: "Anime-Sama",
    url: "https://anime-sama.tv",
    content: "Animes VOSTFR/VF et scans",
  },
  toonaki: {
    id: "toonaki",
    name: "Toonaki",
    url: "https://toonaki.com/fr",
    content: "Manhwas, webtoons et mangas VF",
  },
} as const;

export type SourceId = keyof typeof SOURCES;

/** Préfixe des identifiants Toonaki pour éviter toute collision avec les slugs d'anime-sama. */
export const TOONAKI_PREFIX = "toonaki:";

export const toonakiSlug = (slug: string) => `${TOONAKI_PREFIX}${slug}`;
export const toonakiRawSlug = (slug: string) =>
  slug.startsWith(TOONAKI_PREFIX) ? slug.slice(TOONAKI_PREFIX.length) : slug;
export const isToonakiSlug = (slug: string) => slug.startsWith(TOONAKI_PREFIX);
