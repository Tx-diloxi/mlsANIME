import type { Episode, Lang } from "./types";

/** Langues réellement disponibles dans une liste d'épisodes (`undefined` tant qu'elle charge). */
export function availableLangs(episodes: Episode[] | undefined) {
  return {
    sub: episodes?.some((e) => e.sub) ?? false,
    dub: episodes?.some((e) => e.dub) ?? false,
  };
}

/** Langue préférée, ou l'autre si la préférée n'existe pas pour cette saison. */
export function pickLang(preferred: Lang, episodes: Episode[] | undefined): Lang {
  if (!episodes) return preferred;
  const { sub, dub } = availableLangs(episodes);
  if (preferred === "dub" && !dub && sub) return "sub";
  if (preferred === "sub" && !sub && dub) return "dub";
  return preferred;
}

/** Le sélecteur n'a de sens que si les deux langues existent. */
export function hasBothLangs(episodes: Episode[] | undefined) {
  const { sub, dub } = availableLangs(episodes);
  return sub && dub;
}
