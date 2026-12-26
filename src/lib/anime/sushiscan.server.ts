import { cached, getSourceText } from "./http";
import { SOURCES } from "./sources";
import type { SourceAdapter } from "./source-module";
import {
  chapterUrl,
  genreSlug,
  hasNextPage,
  parseCards,
  parseScanChapters,
  parseScanPages,
  parseSeriesLinks,
  parseSeriesPage,
  SUSHISCAN_REFERER,
} from "./sushiscan.parsers";
import type {
  AnimeCard,
  AnimeDetails,
  CatalogueFilters,
  CataloguePage,
  HomeSection,
  ScanChapter,
} from "./types";

// Adaptateur serveur pour sushiscan.net (scans VF) : HTML SSR + lecteur ts_reader.run.
// Les URL de planches restent absolues : c'est /api/img qui ajoute le Referer requis par c.sushiscan.net.

const BASE = SOURCES.sushiscan.url;
const TTL = 7 * 60_000;

async function fetchHtml(path: string): Promise<string> {
  const url = /^https?:\/\//i.test(path) ? path : `${BASE}${path}`;
  const { status, text } = await getSourceText(url, SUSHISCAN_REFERER);
  if (status !== 200 || !text) {
    throw new Error(`Sushiscan: lecture impossible (${url}, HTTP ${status})`);
  }
  return text;
}

const getPage = (path: string) => cached(`sushiscan:html:${path}`, TTL, () => fetchHtml(path));

function cleanRaw(raw: string): string {
  const slug = raw.trim().replace(/^\/+|\/+$/g, "");
  if (!slug || !/^[\w-]+$/.test(slug)) {
    throw new Error(`Sushiscan: identifiant de série invalide « ${raw} »`);
  }
  return slug;
}

export async function getHome(): Promise<HomeSection[]> {
  try {
    const html = await getPage("/");
    const items = parseCards(html).slice(0, 40);
    return items.length ? [{ id: "sushiscan-updates", title: "Nouveautés Sushiscan", items }] : [];
  } catch {
    return [];
  }
}

export async function getCatalogue(
  page: number,
  filters: CatalogueFilters = {},
): Promise<CataloguePage> {
  const n = Math.max(1, Math.floor(page) || 1);
  const genre = filters.genre?.trim() ? genreSlug(filters.genre) : "";
  const path = genre
    ? n > 1
      ? `/genres/${genre}/page/${n}/`
      : `/genres/${genre}/`
    : n > 1
      ? `/catalogue/?page=${n}`
      : "/catalogue/";

  try {
    const html = await getPage(path);
    const items = parseCards(html);
    return {
      items: (items.length ? items : parseSeriesLinks(html)).slice(0, 50),
      page: n,
      hasMore: hasNextPage(html, n),
    };
  } catch {
    return { items: [], page: n, hasMore: false };
  }
}

export async function search(query: string): Promise<AnimeCard[]> {
  const q = query.trim();
  if (!q) return [];
  try {
    const html = await getPage(`/?s=${encodeURIComponent(q)}`);
    return parseCards(html);
  } catch {
    return [];
  }
}

export async function getSeries(raw: string): Promise<AnimeDetails> {
  const slug = cleanRaw(raw);
  const html = await getPage(`/catalogue/${encodeURIComponent(slug)}/`);
  const series = parseSeriesPage(html, slug);
  if (!/<h1[^>]*\bentry-title\b/i.test(html) || !series.image) {
    throw new Error(`Sushiscan: fiche série invalide ou introuvable pour « ${raw} »`);
  }
  return series;
}

export async function getScanChapters(raw: string): Promise<ScanChapter[]> {
  try {
    const html = await getPage(`/catalogue/${cleanRaw(raw)}/`);
    return parseScanChapters(html);
  } catch {
    return [];
  }
}

export async function getScanPages(raw: string, chapter: number): Promise<string[]> {
  const slug = cleanRaw(raw);
  const n = Math.floor(chapter);
  if (!Number.isFinite(n) || n < 1) {
    throw new Error(`Sushiscan: numéro de chapitre invalide (${chapter})`);
  }
  const html = await getPage(chapterUrl(slug, n));
  const pages = parseScanPages(html);
  if (!pages.length) {
    throw new Error(`Sushiscan: aucune planche trouvée pour ${raw} chapitre ${n}`);
  }
  return pages;
}

export async function probe(): Promise<string> {
  const html = await fetchHtml("/");
  const count = parseCards(html).length;
  if (!count) throw new Error("Sushiscan: aucune carte sur l'accueil");
  return `${count} cartes`;
}

export const sushiscanAdapter: SourceAdapter = {
  id: "sushiscan",
  getHome,
  getCatalogue,
  search,
  getSeries,
  getScanChapters,
  getScanPages,
  probe,
};
