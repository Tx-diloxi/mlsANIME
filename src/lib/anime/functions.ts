import { createServerFn } from "@tanstack/react-start";
import type { CatalogueFilters, Lang, SourceId } from "./types";

export const fetchHome = createServerFn({ method: "GET" }).handler(async () => {
  const { getAllHome } = await import("./catalog.server");
  return getAllHome();
});

export const fetchCatalogue = createServerFn({ method: "GET" })
  .validator((data: { page: number } & CatalogueFilters) => data)
  .handler(async ({ data }) => {
    const { getCatalogue } = await import("./catalog.server");
    const { page, ...filters } = data;
    return getCatalogue(page, filters);
  });

export const fetchSearch = createServerFn({ method: "GET" })
  .validator((data: { query: string; source?: SourceId }) => data)
  .handler(async ({ data }) => {
    const { searchAll } = await import("./catalog.server");
    return searchAll(data.query, data.source);
  });

export const fetchAnime = createServerFn({ method: "GET" })
  .validator((data: { slug: string }) => data)
  .handler(async ({ data }) => {
    const { getDetails } = await import("./catalog.server");
    return getDetails(data.slug);
  });

/** Repli côté fiche : retente la résolution du logo si elle a échoué au premier chargement. */
export const fetchAnimeLogo = createServerFn({ method: "GET" })
  .validator((data: { title: string }) => data)
  .handler(async ({ data }) => {
    const { getAnimeTitleLogo } = await import("./title-logo.server");
    return getAnimeTitleLogo(data.title);
  });

export const fetchEpisodes = createServerFn({ method: "GET" })
  .validator((data: { slug: string; base: string }) => data)
  .handler(async ({ data }) => {
    const { getSeasonEpisodes } = await import("./catalog.server");
    return getSeasonEpisodes(data.slug, data.base);
  });

export const fetchStreams = createServerFn({ method: "GET" })
  .validator((data: { id: string; lang: Lang }) => data)
  .handler(async ({ data }) => {
    const { getStreams } = await import("./catalog.server");
    return getStreams(data.id, data.lang);
  });

export const fetchScans = createServerFn({ method: "GET" })
  .validator((data: { slug: string; base: string }) => data)
  .handler(async ({ data }) => {
    const { getBook } = await import("./catalog.server");
    return getBook(data.slug, data.base);
  });

/** Planches d'un chapitre pour les sources à liste d'images explicite. */
export const fetchScanPages = createServerFn({ method: "GET" })
  .validator((data: { slug: string; base: string; chapter: number }) => data)
  .handler(async ({ data }) => {
    const { getChapterPages } = await import("./catalog.server");
    return getChapterPages(data.slug, data.base, data.chapter);
  });

export const fetchPlanning = createServerFn({ method: "GET" }).handler(async () => {
  const { getAllPlanning } = await import("./catalog.server");
  return getAllPlanning();
});

/** Rapport de santé. `wait: false` : dernier rapport connu, sans attendre (bandeau). */
export const fetchHealth = createServerFn({ method: "GET" })
  .validator((data: { wait: boolean }) => data)
  .handler(async ({ data }) => {
    const { getHealth } = await import("./health.server");
    return getHealth(data.wait);
  });
