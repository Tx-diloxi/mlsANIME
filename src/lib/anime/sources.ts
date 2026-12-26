/** Sources de catalogue reliées au site, avec leur préfixe d'identifiant. */
export const SOURCES = {
  "anime-sama": {
    id: "anime-sama",
    name: "Anime-Sama",
    url: "https://anime-sama.tv",
    prefix: "",
    content: "Animes VOSTFR/VF et scans",
  },
  sushiscan: {
    id: "sushiscan",
    name: "Sushiscan",
    url: "https://sushiscan.net",
    prefix: "ss:",
    content: "Scans VF",
  },
  "manga-scantrad": {
    id: "manga-scantrad",
    name: "Manga-Scantrad",
    url: "https://manga-scantrad.com",
    prefix: "ms:",
    content: "Scans VF",
  },
  poseidon: {
    id: "poseidon",
    name: "Poseidon Scans",
    url: "https://poseidon-scans.net",
    prefix: "ps:",
    content: "Scans VF",
  },
  animoflix: {
    id: "animoflix",
    name: "AnimoFlix",
    url: "https://animoflix.to",
    prefix: "af:",
    content: "Animes VF/VOSTFR et scans",
  },
} as const;

export type SourceId = keyof typeof SOURCES;
export const SOURCE_IDS = Object.keys(SOURCES) as SourceId[];

/** Préfixe court des identifiants d'épisode (`as:` anime-sama, `af:` animoflix). */
export const EPISODE_SOURCE_PREFIX: Partial<Record<string, SourceId>> = {
  as: "anime-sama",
  af: "animoflix",
};

export function sourceFromSlug(slug: string): SourceId {
  for (const id of SOURCE_IDS) {
    const prefix = SOURCES[id].prefix;
    if (prefix && slug.startsWith(prefix)) return id;
  }
  return "anime-sama";
}

export const sourceSlug = (id: SourceId, slug: string) => `${SOURCES[id].prefix}${slug}`;

export function rawSlug(slug: string): string {
  const prefix = SOURCES[sourceFromSlug(slug)].prefix;
  return prefix ? slug.slice(prefix.length) : slug;
}
