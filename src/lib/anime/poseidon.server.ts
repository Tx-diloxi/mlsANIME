import { cached, getSourceText } from "./http";
import { SOURCES } from "./sources";
import type { SourceAdapter } from "./source-module";
import {
  chapterUrl,
  matchesQuery,
  parseCards,
  parseMaxPage,
  parseScanChapters,
  parseScanPages,
  parseSeries,
  POSEIDON_REFERER,
  seriesUrl,
} from "./poseidon.parsers";
import type {
  AnimeCard,
  AnimeDetails,
  CatalogueFilters,
  CataloguePage,
  HomeSection,
  ScanChapter,
} from "./types";

// Adaptateur serveur pour poseidon-scans.net : Next.js SSR + planches `/api/chapters/...`.
// Les URL de planches restent absolues : /api/img ajoute le Referer de poseidon-scans.net.

const BASE = SOURCES.poseidon.url;
const TTL = 7 * 60_000;

async function fetchHtml(path: string): Promise<string> {
  const url = /^https?:\/\//i.test(path) ? path : `${BASE}${path}`;
  const { status, text } = await getSourceText(url, POSEIDON_REFERER);
  if (status !== 200 || !text) {
    throw new Error(`Poseidon Scans: lecture impossible (${url}, HTTP ${status})`);
  }
  return text;
}

const getPage = (path: string) => cached(`poseidon:html:${path}`, TTL, () => fetchHtml(path));

function cleanRaw(raw: string): string {
  const slug = raw.trim().replace(/^\/+|\/+$/g, "");
  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
    throw new Error(`Poseidon Scans: identifiant de série invalide « ${raw} »`);
  }
  return slug;
}

export async function getHome(): Promise<HomeSection[]> {
  try {
    const html = await getPage("/");
    const items = parseCards(html).slice(0, 40);
    return items.length
      ? [{ id: "poseidon-updates", title: "Nouveautés Poseidon Scans", items }]
      : [];
  } catch {
    return [];
  }
}

export async function getCatalogue(
  page: number,
  filters: CatalogueFilters = {},
): Promise<CataloguePage> {
  const n = Math.max(1, Math.floor(page) || 1);
  const genre = filters.genre
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");
  const path = genre
    ? `/genres/${genre}${n > 1 ? `?page=${n}` : ""}`
    : `/populaires${n > 1 ? `?page=${n}` : ""}`;
  try {
    const html = await getPage(path);
    const items = parseCards(html);
    return { items, page: n, hasMore: n < parseMaxPage(html) };
  } catch {
    return { items: [], page: n, hasMore: false };
  }
}

export async function search(query: string): Promise<AnimeCard[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const html = await getPage(`/recherche?q=${encodeURIComponent(q)}`);
    const cards = parseCards(html);
    const matched = cards.filter((c) => matchesQuery(c, q));
    return (matched.length ? matched : cards).slice(0, 30);
  } catch {
    return [];
  }
}

export async function getSeries(raw: string): Promise<AnimeDetails> {
  const slug = cleanRaw(raw);
  const html = await getPage(seriesUrl(slug));
  return parseSeries(html, slug);
}

export async function getScanChapters(raw: string): Promise<ScanChapter[]> {
  try {
    const html = await getPage(seriesUrl(cleanRaw(raw)));
    return parseScanChapters(html, cleanRaw(raw));
  } catch {
    return [];
  }
}

export async function getScanPages(raw: string, chapter: number): Promise<string[]> {
  const slug = cleanRaw(raw);
  const n = Math.floor(chapter);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`Poseidon Scans: numéro de chapitre invalide (${chapter})`);
  }
  const html = await getPage(chapterUrl(slug, n));
  return parseScanPages(html, `${slug} chapitre ${n}`);
}

export async function probe(): Promise<string> {
  const html = await fetchHtml("/");
  const count = parseCards(html).length;
  if (!count) throw new Error("Poseidon Scans: aucune carte sur l'accueil");
  return `${count} cartes`;
}

export const poseidonAdapter: SourceAdapter = {
  id: "poseidon",
  getHome,
  getCatalogue,
  search,
  getSeries,
  getScanChapters,
  getScanPages,
  probe,
};
