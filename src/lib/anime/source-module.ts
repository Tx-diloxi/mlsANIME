import type { SourceId } from "./sources";
import type {
  AnimeCard,
  AnimeDetails,
  CatalogueFilters,
  CataloguePage,
  Episode,
  HomeSection,
  Lang,
  ScanChapter,
  StreamSource,
} from "./types";

/**
 * Contrat commun aux sources supplémentaires. Toutes les cartes et fiches
 * renvoient un slug préfixé (`sourceSlug(id, raw)`) et `source: id`.
 * Les fonctions de chapitres reçoivent le slug brut (sans préfixe).
 */
export interface SourceAdapter {
  id: SourceId;
  getHome(): Promise<HomeSection[]>;
  getCatalogue(page: number, filters: CatalogueFilters): Promise<CataloguePage>;
  search(query: string): Promise<AnimeCard[]>;
  getSeries(raw: string): Promise<AnimeDetails>;
  getScanChapters(raw: string): Promise<ScanChapter[]>;
  /** Adresses absolues des planches d'un chapitre (relayées ensuite par /api/img). */
  getScanPages(raw: string, chapter: number): Promise<string[]>;
  getEpisodes?(raw: string, base: string): Promise<Episode[]>;
  getStreams?(episodeId: string, lang: Lang): Promise<StreamSource[]>;
  /** Contrôle de santé rapide : renvoie un détail lisible ou lève une erreur. */
  probe(): Promise<string>;
}
