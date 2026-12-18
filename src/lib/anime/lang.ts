import { useMemo } from "react";
import { useLibraryStore } from "./library-store";
import type { Episode, Lang } from "./types";

export const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: "sub", label: "VOSTFR" },
  { value: "dub", label: "VF" },
];

export const langLabel = (lang: Lang) => (lang === "dub" ? "VF" : "VOSTFR");

/** Langues réellement disponibles dans une liste d'épisodes (aucune tant qu'elle charge). */
export function availableLangs(episodes: Episode[] | undefined) {
  return {
    sub: episodes?.some((e) => e.sub) ?? false,
    dub: episodes?.some((e) => e.dub) ?? false,
  };
}

/** Langue demandée, ou l'autre si la saison n'existe pas dans celle-là (liste encore inconnue : on garde). */
export function resolveLang(
  wanted: Lang,
  available: { sub: boolean; dub: boolean },
  known = true,
): Lang {
  if (!known) return wanted;
  if (wanted === "dub" && !available.dub && available.sub) return "sub";
  if (wanted === "sub" && !available.sub && available.dub) return "dub";
  return wanted;
}

/**
 * Langue à utiliser pour une saison : celle demandée (sinon la préférée), ou l'autre si la saison
 * n'existe pas dans celle-là. Rend aussi les épisodes de cette langue et les langues disponibles.
 */
export function useEpisodeLang(episodes: Episode[] | undefined, requested?: Lang) {
  const preferred = useLibraryStore((s) => s.lang);
  // « Auto » : la VF d'abord ; le repli ci-dessous donne le VOSTFR quand la saison n'a pas de VF.
  const wanted: Lang = requested ?? (preferred === "auto" ? "dub" : preferred);
  return useMemo(() => {
    const available = availableLangs(episodes);
    const lang = resolveLang(wanted, available, Boolean(episodes));
    const list = (episodes ?? []).filter((e) => (lang === "dub" ? e.dub : e.sub));
    return { lang, list, available };
  }, [episodes, wanted]);
}
