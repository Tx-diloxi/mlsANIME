import { createServerFn } from "@tanstack/react-start";
import type { CatalogueFilters, Lang } from "./types";

export const fetchHome = createServerFn({ method: "GET" }).handler(async () => {
  const { getHome } = await import("./anime-sama.server");
  return getHome();
});

export const fetchCatalogue = createServerFn({ method: "GET" })
  .validator((data: { page: number } & CatalogueFilters) => data)
  .handler(async ({ data }) => {
    const { getCataloguePage } = await import("./anime-sama.server");
    const { page, ...filters } = data;
    return getCataloguePage(page, filters);
  });

export const fetchSearch = createServerFn({ method: "GET" })
  .validator((data: { query: string }) => data)
  .handler(async ({ data }) => {
    const { searchAnime } = await import("./anime-sama.server");
    return searchAnime(data.query);
  });

export const fetchAnime = createServerFn({ method: "GET" })
  .validator((data: { slug: string }) => data)
  .handler(async ({ data }) => {
    const { getAnimeDetails } = await import("./anime-sama.server");
    return getAnimeDetails(data.slug);
  });

export const fetchEpisodes = createServerFn({ method: "GET" })
  .validator((data: { slug: string; base: string }) => data)
  .handler(async ({ data }) => {
    const { getEpisodes } = await import("./anime-sama.server");
    return getEpisodes(data.slug, data.base);
  });

export const fetchStreams = createServerFn({ method: "GET" })
  .validator((data: { id: string; lang: Lang }) => data)
  .handler(async ({ data }) => {
    const { resolveStreams } = await import("./anime-sama.server");
    return resolveStreams(data.id, data.lang);
  });

export const fetchScans = createServerFn({ method: "GET" })
  .validator((data: { slug: string; base: string }) => data)
  .handler(async ({ data }) => {
    const { getScanBook } = await import("./anime-sama.server");
    return getScanBook(data.slug, data.base);
  });

export const fetchPlanning = createServerFn({ method: "GET" }).handler(async () => {
  const { getPlanning } = await import("./anime-sama.server");
  return getPlanning();
});

/** Deuxième source : catalogue, recherche et fiches Toonaki. */
export const fetchToonakiHome = createServerFn({ method: "GET" }).handler(async () => {
  const { getToonakiHome } = await import("./toonaki.server");
  return getToonakiHome();
});

export const fetchToonakiCatalogue = createServerFn({ method: "GET" })
  .validator((data: { page: number } & CatalogueFilters) => data)
  .handler(async ({ data }) => {
    const { getToonakiCatalogue } = await import("./toonaki.server");
    const { page, ...filters } = data;
    return getToonakiCatalogue(page, filters);
  });

export const fetchToonakiSearch = createServerFn({ method: "GET" })
  .validator((data: { query: string }) => data)
  .handler(async ({ data }) => {
    const { searchToonaki } = await import("./toonaki.server");
    return searchToonaki(data.query);
  });

export const fetchToonakiSeries = createServerFn({ method: "GET" })
  .validator((data: { slug: string }) => data)
  .handler(async ({ data }) => {
    const { getToonakiSeries } = await import("./toonaki.server");
    return getToonakiSeries(data.slug);
  });

/** Rapport de santé. `wait: false` : dernier rapport connu, sans attendre (bandeau). */
export const fetchHealth = createServerFn({ method: "GET" })
  .validator((data: { wait: boolean }) => data)
  .handler(async ({ data }) => {
    const { getHealth } = await import("./health.server");
    return getHealth(data.wait);
  });
