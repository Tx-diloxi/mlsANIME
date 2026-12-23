import type { SourceId } from "./sources";

export interface AnimeCard {
  slug: string;
  title: string;
  image: string;
  banner: string;
  /** Source d'origine ; absente = anime-sama (rétrocompatibilité des favoris). */
  source?: SourceId;
  /** Sous-titre court sous le titre (ex. « Chapitre 48 »). */
  caption?: string;
}

export interface Season {
  /** Chemin sans la langue, ex. "saison1", "film", "oav". */
  base: string;
  label: string;
  langs: string[];
  /** "scan" : planches de manga au lieu d'épisodes vidéo. */
  kind?: "anime" | "scan";
}

export interface ScanChapter {
  number: number;
  pages: number;
}

export interface ScanBook {
  /** Nom exact de l'œuvre côté source, utilisé dans l'adresse des planches. */
  name: string;
  /** Nom du dossier des planches : le titre brut du site, espace finale comprise. */
  folder: string;
  chapters: ScanChapter[];
}

export interface AnimeDetails extends AnimeCard {
  description: string;
  seasons: Season[];
}

export interface Episode {
  /** Identifiant stable : as:<slug>:<base>/<langue>:<index> */
  id: string;
  number: number;
  label: string;
  title: string;
  sub: boolean;
  dub: boolean;
}

export interface HomeSection {
  id: string;
  title: string;
  items: AnimeCard[];
}

export type Lang = "sub" | "dub";

export interface StreamSource {
  kind: "mp4" | "hls" | "iframe";
  /** mp4/hls : URL passant par le proxy du site ; iframe : page du lecteur d'origine. */
  url: string;
  host: string;
  lang: Lang;
}

/** Filtres du catalogue (tous facultatifs). */
export interface CatalogueFilters {
  genre?: string;
  type?: CatalogueType;
  tri?: CatalogueSort;
  anneeMin?: number;
  anneeMax?: number;
}

export type CatalogueType = "Anime" | "Scans" | "Film";

export type CatalogueSort = "pertinence" | "recent" | "ancien" | "titre" | "note";

export interface CataloguePage {
  items: AnimeCard[];
  page: number;
  hasMore: boolean;
}

export interface PlanningItem {
  slug: string;
  title: string;
  image: string;
  /** Heure de sortie, ex. "13h50". */
  time: string;
  /** Ex. "Saison 1 · Épisode 11". */
  label: string;
  lang: Lang;
}

export interface PlanningDay {
  name: string;
  /** Ex. "14/12". */
  date: string;
  today: boolean;
  items: PlanningItem[];
}

export interface ToonakiChapter {
  number: number;
  /** Adresse du chapitre sur toonaki.com (lecture sur le site d'origine). */
  url: string;
  /** Ex. « il y a 3 j », quand la page des nouveautés le donne. */
  age?: string;
}

export interface ToonakiSeries extends AnimeCard {
  source: "toonaki";
  description: string;
  author: string;
  genres: string[];
  /** Nombre de chapitres annoncé par la fiche (peut être supérieur à `chapters.length`). */
  totalChapters?: number;
  chapters: ToonakiChapter[];
}
