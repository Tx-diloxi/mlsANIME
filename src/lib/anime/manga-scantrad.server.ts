import { cached, getSourceText } from "./http";
import type { SourceAdapter } from "./source-module";
import {
  hasNextPage,
  MS_BASE,
  MS_REFERER,
  MS_SOURCE,
  parseCards,
  parseChapterList,
  parseScanPages,
  parseSeriesPage,
} from "./manga-scantrad.parsers";
import type {
  AnimeCard,
  AnimeDetails,
  CatalogueFilters,
  CataloguePage,
  HomeSection,
  ScanChapter,
} from "./types";

// Port serveur de Manga-Scantrad (WordPress Madara) : pages HTML + liste de chapitres AJAX.
const TTL = 6 * 60_000;
const CHAPTER_TTL = 10 * 60_000;
const PAGES_TTL = 10 * 60_000;

const fetchText = (url: string, referer = MS_REFERER, method: "GET" | "POST" = "GET") =>
  getSourceText(url, referer, 15000, method);

function safeSlug(raw: string): string {
  return encodeURIComponent(
    String(raw ?? "")
      .trim()
      .replace(/^\/+|\/+$/g, ""),
  );
}

function seriesUrl(raw: string): string {
  return `${MS_BASE}/manga/${safeSlug(raw)}/`;
}

async function loadHome(): Promise<AnimeCard[]> {
  return cached("ms:home", TTL, async () => {
    const res = await fetchText(`${MS_BASE}/`);
    if (res.status !== 200)
      throw new Error(`Manga-Scantrad : accueil inaccessible (HTTP ${res.status})`);
    return parseCards(res.text).slice(0, 40);
  });
}

export const mangaScantradAdapter: SourceAdapter = {
  id: MS_SOURCE,

  async getHome(): Promise<HomeSection[]> {
    const items = await loadHome();
    return items.length
      ? [{ id: "manga-scantrad-updates", title: "Nouveautés Manga-Scantrad", items }]
      : [];
  },

  async getCatalogue(page: number, filters: CatalogueFilters = {}): Promise<CataloguePage> {
    const n = Math.max(1, Math.floor(page) || 1);
    const genre = filters.genre
      ?.trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    let url = genre ? `${MS_BASE}/manga-genre/${genre}/` : `${MS_BASE}/`;
    if (n > 1) url += `page/${n}/`;
    return cached(`ms:catalogue:${genre || "all"}:${n}`, TTL, async () => {
      const res = await fetchText(url);
      if (res.status !== 200) return { items: [], page: n, hasMore: false };
      const items = parseCards(res.text).slice(0, 50);
      const hasPagination = /wp-pagenavi|rel=["']next["']|\/page\/\d+/i.test(res.text);
      const hasMore = hasPagination ? hasNextPage(res.text, n) : items.length >= 20;
      return { items, page: n, hasMore };
    });
  },

  async search(query: string): Promise<AnimeCard[]> {
    const q = query.trim();
    if (q.length < 2) return [];
    const url = `${MS_BASE}/?s=${encodeURIComponent(q)}&post_type=wp-manga`;
    return cached(`ms:search:${q.toLowerCase()}`, TTL, async () => {
      try {
        const res = await fetchText(url);
        return res.status === 200 ? parseCards(res.text) : [];
      } catch {
        return [];
      }
    });
  },

  async getSeries(raw: string): Promise<AnimeDetails> {
    const url = seriesUrl(raw);
    return cached(`ms:series:${safeSlug(raw)}`, TTL, async () => {
      const res = await fetchText(url, MS_REFERER);
      if (res.status !== 200 || res.text.length < 200) {
        throw new Error(`Manga-Scantrad : fiche « ${raw} » inaccessible (HTTP ${res.status})`);
      }
      if (!/(?:<h1\b|og:title|wp-manga|summary_content|entry-content)/i.test(res.text)) {
        throw new Error(`Manga-Scantrad : HTML invalide sur la fiche « ${raw} »`);
      }
      return parseSeriesPage(res.text, raw);
    });
  },

  async getScanChapters(raw: string): Promise<ScanChapter[]> {
    const slug = safeSlug(raw);
    const url = seriesUrl(raw);
    return cached(`ms:chapters:${slug}`, CHAPTER_TTL, async () => {
      const pages: ScanChapter[] = [];
      const seen = new Set<number>();
      for (let t = 1; t <= 2; t++) {
        const res = await fetchText(`${url}ajax/chapters/?t=${t}`, url, "POST");
        if (res.status !== 200) break;
        const found = parseChapterList(res.text);
        for (const c of found) {
          if (seen.has(c.number)) continue;
          seen.add(c.number);
          pages.push(c);
        }
        // Madara sert 50 chapitres par page : on ne demande une page 2 que si la première est pleine.
        if (t === 1 && found.length < 50) break;
      }
      return pages.sort((a, b) => a.number - b.number);
    });
  },

  async getScanPages(raw: string, chapter: number): Promise<string[]> {
    const n = Math.floor(chapter);
    if (!Number.isFinite(n) || n < 1) {
      throw new Error(`Manga-Scantrad : numéro de chapitre invalide (${chapter})`);
    }
    const url = `${seriesUrl(raw)}chapitre-${n}/`;
    return cached(`ms:pages:${safeSlug(raw)}:${n}`, PAGES_TTL, async () => {
      const res = await fetchText(url, MS_REFERER);
      if (res.status !== 200) {
        throw new Error(
          `Manga-Scantrad : chapitre ${n} de « ${raw} » inaccessible (HTTP ${res.status})`,
        );
      }
      if (!/reading-content|wp-manga-chapter-img|stockage\.manga-scantrad\.com/i.test(res.text)) {
        throw new Error(`Manga-Scantrad : HTML invalide sur le chapitre ${n} de « ${raw} »`);
      }
      const urls = parseScanPages(res.text);
      if (!urls.length) {
        throw new Error(`Manga-Scantrad : aucune planche trouvée pour « ${raw} » chapitre ${n}`);
      }
      return urls;
    });
  },

  async probe(): Promise<string> {
    const items = await loadHome();
    if (!items.length) throw new Error("Manga-Scantrad : aucune carte détectée sur l'accueil");
    return `Manga-Scantrad OK — ${items.length} cartes sur l'accueil`;
  },
};
