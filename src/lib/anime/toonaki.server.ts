import { cached, getSourceText } from "./http";
import { parseToonakiCards, parseToonakiSeries, parseToonakiUpdates } from "./toonaki.parsers";
import { SOURCES } from "./sources";
import type {
  AnimeCard,
  CatalogueFilters,
  CataloguePage,
  HomeSection,
  ToonakiSeries,
} from "./types";

export const TOONAKI_ORIGIN = SOURCES.toonaki.url;

const SORTS: Record<string, string> = {
  pertinence: "popular",
  recent: "updates",
  note: "rating",
  titre: "a-z",
};

const text = (path: string, timeoutMs = 15000) =>
  getSourceText(`${TOONAKI_ORIGIN}${path}`, `${TOONAKI_ORIGIN}/`, timeoutMs);

/** Nouveautés et tops Toonaki, affichés à la suite des rangées anime-sama sur l'accueil. */
export async function getToonakiHome(): Promise<HomeSection[]> {
  return cached("toonaki:home", 5 * 60_000, async () => {
    const [updates, tops] = await Promise.all([text("/updates"), text("/tops")]);
    const sections: HomeSection[] = [];
    const fresh = parseToonakiUpdates(updates.text).slice(0, 20);
    const top = parseToonakiCards(tops.text).slice(0, 20);
    if (fresh.length) {
      sections.push({ id: "toonaki-updates", title: "Nouveautés Toonaki", items: fresh });
    }
    if (top.length) {
      sections.push({ id: "toonaki-tops", title: "Tops Toonaki", items: top });
    }
    return sections;
  });
}

/** Catalogue Toonaki : la page SSR en livre 60, sans pagination côté serveur. */
export async function getToonakiCatalogue(
  page: number,
  filters: CatalogueFilters = {},
): Promise<CataloguePage> {
  const n = Math.max(1, Math.floor(page) || 1);
  const genre = filters.genre
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");
  const sort = (filters.tri && SORTS[filters.tri]) || "popular";
  const key = genre ? `genre:${genre}` : `sort:${sort}`;
  return cached(`toonaki:catalogue:${key}`, 5 * 60_000, async () => {
    const res = await text(genre ? `/genre/${genre}` : `/search?sort=${sort}`);
    return { items: parseToonakiCards(res.text), page: n, hasMore: false };
  });
}

export async function searchToonaki(query: string): Promise<AnimeCard[]> {
  const term = query.trim();
  if (term.length < 2) return [];
  return cached(`toonaki:search:${term.toLowerCase()}`, 5 * 60_000, async () => {
    const res = await text(`/search?q=${encodeURIComponent(term)}`);
    return parseToonakiCards(res.text);
  });
}

/** Fiche Toonaki : métadonnées et chapitres publiés (la lecture se fait sur toonaki.com). */
export async function getToonakiSeries(slug: string): Promise<ToonakiSeries> {
  if (!/^[a-z0-9-]+$/i.test(slug)) throw new Error("Identifiant Toonaki invalide");
  return cached(`toonaki:series:${slug}`, 10 * 60_000, async () => {
    const res = await text(`/${slug}`);
    const series = parseToonakiSeries(res.text, slug);
    if (!series) throw new Error("Œuvre Toonaki introuvable ou site indisponible");
    return series;
  });
}
