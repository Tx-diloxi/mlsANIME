import {
  getAnimeDetails,
  getCataloguePage,
  getEpisodes,
  getHome,
  getPlanning,
  getScanBook,
  resolveStreams,
  searchAnime,
} from "./anime-sama.server";
import { parseEpisodeId } from "./format";
import { imageUrl } from "@/lib/image-url";
import { rawSlug, sourceFromSlug, type SourceId } from "./sources";
import type { SourceAdapter } from "./source-module";
import type {
  AnimeCard,
  AnimeDetails,
  CatalogueFilters,
  CataloguePage,
  Episode,
  HomeSection,
  Lang,
  PlanningDay,
  ScanBook,
  StreamSource,
} from "./types";

// Dispatch serveur entre anime-sama et les quatre sources supplémentaires.
// Les modules de sources sont chargés à la demande et ne sont jamais envoyés au client.

type ExtraSource = Exclude<SourceId, "anime-sama">;
let adaptersPromise: Promise<Record<ExtraSource, SourceAdapter>> | null = null;

function adapters(): Promise<Record<ExtraSource, SourceAdapter>> {
  adaptersPromise ??= Promise.all([
    import("./sushiscan.server"),
    import("./manga-scantrad.server"),
    import("./poseidon.server"),
    import("./animoflix.server"),
  ]).then(([ss, ms, ps, af]) => ({
    sushiscan: ss.sushiscanAdapter,
    "manga-scantrad": ms.mangaScantradAdapter,
    poseidon: ps.poseidonAdapter,
    animoflix: af.animoflixAdapter,
  }));
  return adaptersPromise;
}

const EXTRA_IDS: ExtraSource[] = ["sushiscan", "manga-scantrad", "poseidon", "animoflix"];

/** Accueil : rangées anime-sama puis une rangée par source disponible. */
export async function getAllHome(): Promise<HomeSection[]> {
  const list = await adapters();
  const extras: HomeSection[][] = await Promise.all(
    EXTRA_IDS.map(async (id) => {
      try {
        return await list[id].getHome();
      } catch {
        return [];
      }
    }),
  );
  const sections = [...(await getHome()), ...extras.flat()];
  // Logos de l'affiche pour les 6 cartes de la une (cache 24 h, repli sur le texte).
  const featured: AnimeCard[] = [];
  const seen = new Set<string>();
  for (const section of sections) {
    for (const item of section.items) {
      if (!item.banner || item.banner === item.image || seen.has(item.title)) continue;
      seen.add(item.title);
      featured.push(item);
      if (featured.length >= 6) break;
    }
    if (featured.length >= 6) break;
  }
  const { getAnimeTitleLogo } = await import("./title-logo.server");
  const logos = new Map(
    await Promise.all(
      featured.map(async (item) => [item.title, await getAnimeTitleLogo(item.title)] as const),
    ),
  );
  return sections.map((s) => ({
    ...s,
    items: s.items.map((item) => ({ ...item, logo: logos.get(item.title) ?? undefined })),
  }));
}

export async function getCatalogue(
  page: number,
  filters: CatalogueFilters = {},
): Promise<CataloguePage> {
  const { source, ...rest } = filters;
  if (source && source !== "anime-sama") {
    const list = await adapters();
    return list[source].getCatalogue(page, rest);
  }
  return getCataloguePage(page, rest);
}

/** Recherche : une source précise, ou toutes fusionnées (plafonnées par source). */
export async function searchAll(query: string, source?: SourceId): Promise<AnimeCard[]> {
  const term = query.trim();
  if (term.length < 2) return [];
  if (source) {
    if (source === "anime-sama") return searchAnime(term);
    const list = await adapters();
    return list[source].search(term);
  }
  const list = await adapters();
  const results = await Promise.allSettled([
    searchAnime(term),
    ...EXTRA_IDS.map((id) => list[id].search(term)),
  ]);
  return results.flatMap((r, i) =>
    r.status === "fulfilled" ? r.value.slice(0, i === 0 ? 12 : 8) : [],
  );
}

export async function getDetails(slug: string): Promise<AnimeDetails> {
  const source = sourceFromSlug(slug);
  const raw = rawSlug(slug);
  const details: AnimeDetails =
    source === "anime-sama"
      ? { ...(await getAnimeDetails(raw)), source: "anime-sama" }
      : await (await adapters())[source].getSeries(raw);
  const { getAnimeTitleLogo } = await import("./title-logo.server");
  return { ...details, logo: (await getAnimeTitleLogo(details.title)) ?? undefined };
}

export async function getSeasonEpisodes(slug: string, base: string): Promise<Episode[]> {
  const source = sourceFromSlug(slug);
  const raw = rawSlug(slug);
  if (source === "anime-sama") return getEpisodes(raw, base);
  if (source === "animoflix") {
    const list = await adapters();
    return list.animoflix.getEpisodes?.(raw, base) ?? [];
  }
  return [];
}

export async function getBook(slug: string, base: string): Promise<ScanBook> {
  const source = sourceFromSlug(slug);
  const raw = rawSlug(slug);
  if (source === "anime-sama") return getScanBook(raw, base);
  const list = await adapters();
  const chapters = await list[source].getScanChapters(raw);
  const title = await list[source]
    .getSeries(raw)
    .then((s) => s.title)
    .catch(() => raw);
  return { name: title, folder: "", chapters };
}

/** Liste de planches relayées par /api/img, pour les sources à URL explicite. */
export async function getChapterPages(
  slug: string,
  _base: string,
  chapter: number,
): Promise<string[]> {
  const source = sourceFromSlug(slug);
  if (source === "anime-sama") return [];
  const list = await adapters();
  const urls = await list[source].getScanPages(rawSlug(slug), chapter);
  return urls.map(imageUrl);
}

export async function getStreams(id: string, lang: Lang): Promise<StreamSource[]> {
  const parsed = parseEpisodeId(id);
  if (!parsed) return [];
  if (parsed.source === "anime-sama") return resolveStreams(id, lang);
  if (parsed.source === "animoflix") {
    const list = await adapters();
    return list.animoflix.getStreams?.(id, lang) ?? [];
  }
  return [];
}

export async function getAllPlanning(): Promise<PlanningDay[]> {
  return getPlanning();
}

/** Contrôle en direct d'une source supplémentaire, utilisé par /status. */
export async function probeExtraSource(id: ExtraSource): Promise<string> {
  const list = await adapters();
  return list[id].probe();
}
