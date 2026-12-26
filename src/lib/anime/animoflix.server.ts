import {
  ANIMOFLIX_BASE,
  ANIMOFLIX_REFERER,
  absoluteUrl,
  animoflixEpisodeId,
  buildStreams,
  catalogueQuery,
  filterCards,
  hasNextCataloguePage,
  isHlsHost,
  parseAutocomplete,
  parseCatalogueCards,
  parseEmbedUrls,
  parseEpisodes,
  parseHlsUrl,
  parseHomeCards,
  parseHomeSections,
  parseScanChapters,
  parseScanPages,
  parseSeries,
} from "./animoflix.parsers";
import { cached, getSourceText as getText } from "./http";
import type { SourceAdapter } from "./source-module";
import type {
  AnimeCard,
  AnimeDetails,
  CataloguePage,
  CatalogueFilters,
  Episode,
  HomeSection,
  Lang,
  ScanChapter,
  StreamSource,
} from "./types";

const TTL = 5 * 60_000;
const LONG_TTL = 10 * 60_000;
const SLUG_RE = /^[a-z0-9-]+$/i;
const BASE_RE = /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i;

/** Lecture d'une page HTML du site (status 200 uniquement). */
async function fetchPage(path: string, timeoutMs = 12000): Promise<string> {
  const res = await getText(`${ANIMOFLIX_BASE}${path}`, ANIMOFLIX_REFERER, timeoutMs);
  return res.status === 200 ? res.text : "";
}

export const animoflixAdapter: SourceAdapter = {
  id: "animoflix",

  /** Nouveautés (sorties du jour, derniers épisodes et chapitres) + une rangée populaire. */
  async getHome(): Promise<HomeSection[]> {
    return cached("af:home", TTL, async () => {
      const html = await fetchPage("/");
      const sections = parseHomeSections(html);
      if (!sections.length) return [];
      const latest = sections.slice(0, 4).flatMap((s) => s.items);
      const seen = new Set<string>();
      const items = latest
        .filter((c) => {
          if (seen.has(c.slug)) return false;
          seen.add(c.slug);
          return true;
        })
        .slice(0, 30);
      const out: HomeSection[] = [];
      if (items.length) {
        out.push({ id: "animoflix-updates", title: "Nouveautés AnimoFlix", items });
      }
      const more =
        sections.slice(4).find((s) => /plus vues|ajouts|donghua/i.test(s.title)) ??
        sections.slice(4)[0];
      if (more) {
        out.push({
          id: "animoflix-more",
          title: `${more.title} · AnimoFlix`,
          items: more.items.slice(0, 24),
        });
      }
      return out;
    });
  },

  async getCatalogue(page: number, filters: CatalogueFilters = {}): Promise<CataloguePage> {
    const n = Math.max(1, Math.floor(page) || 1);
    const query = catalogueQuery(n, filters);
    return cached(`af:catalogue:${query}`, TTL, async () => {
      const html = await fetchPage(`/catalogue/${query ? `?${query}` : ""}`);
      return {
        items: parseCatalogueCards(html).slice(0, 50),
        page: n,
        hasMore: hasNextCataloguePage(html, n),
      };
    });
  },

  /** Autocomplétion JSON du site, avec repli sur la recherche du catalogue puis l'accueil. */
  async search(query: string): Promise<AnimeCard[]> {
    const term = query.trim();
    if (term.length < 2) return [];
    return cached(`af:search:${term.toLowerCase()}`, TTL, async () => {
      const res = await getText(
        `${ANIMOFLIX_BASE}/search-autocomplete.php?q=${encodeURIComponent(term)}`,
        ANIMOFLIX_REFERER,
        8000,
      );
      const live = parseAutocomplete(res.text).slice(0, 12);
      if (live.length) return live;

      const catalogue = parseCatalogueCards(
        await fetchPage(`/catalogue/?search=${encodeURIComponent(term)}`, 8000),
      );
      if (catalogue.length) return catalogue.slice(0, 12);

      const home = await animoflixAdapter.getHome();
      return filterCards(
        home.flatMap((s) => s.items),
        term,
      ).slice(0, 12);
    });
  },

  async getSeries(raw: string): Promise<AnimeDetails> {
    if (!SLUG_RE.test(raw)) throw new Error("AnimoFlix : identifiant d'anime invalide");
    return cached(`af:series:${raw}`, LONG_TTL, async () => {
      const html = await fetchPage(`/anime/${raw}/`, 15000);
      if (!html || !/<h1 class="hero-title"/i.test(html)) {
        throw new Error(`AnimoFlix : fiche introuvable pour « ${raw} »`);
      }
      const details = parseSeries(html, raw);
      if (!details.title || !details.description) {
        throw new Error(`AnimoFlix : fiche incomplète pour « ${raw} »`);
      }
      return details;
    });
  },

  async getScanChapters(raw: string): Promise<ScanChapter[]> {
    if (!SLUG_RE.test(raw)) return [];
    return cached(`af:chapters:${raw}`, LONG_TTL, async () => {
      const html = await fetchPage(`/anime/${raw}/scan/vf/`, 15000);
      return parseScanChapters(html);
    });
  },

  async getScanPages(raw: string, chapter: number): Promise<string[]> {
    if (!SLUG_RE.test(raw) || !Number.isInteger(chapter) || chapter < 1) {
      throw new Error("AnimoFlix : chapitre invalide");
    }
    return cached(`af:pages:${raw}:${chapter}`, LONG_TTL, async () => {
      const path = `/anime/${raw}/scan/vf/chapitre-${chapter}/`;
      const html = await fetchPage(path, 15000);
      if (!html || !/<html[\s>]/i.test(html)) {
        throw new Error(`AnimoFlix : chapitre ${chapter} introuvable pour « ${raw} »`);
      }
      const urls = parseScanPages(html);
      if (!urls.length) {
        throw new Error(`AnimoFlix : aucune planche trouvée pour « ${raw} » chapitre ${chapter}`);
      }
      return urls;
    });
  },

  async getEpisodes(raw: string, base: string): Promise<Episode[]> {
    if (!SLUG_RE.test(raw) || !BASE_RE.test(base)) return [];
    return cached(`af:episodes:${raw}:${base}`, TTL, async () => {
      const html = await fetchPage(`/anime/${raw}/${base}/`);
      return parseEpisodes(html, raw, base);
    });
  },

  async getStreams(episodeId: string, lang: Lang): Promise<StreamSource[]> {
    const parsed = animoflixEpisodeId(episodeId);
    if (!parsed) return [];
    const { raw, base, lang: sourceLang, index } = parsed;
    return cached(`af:streams:${episodeId}`, TTL, async () => {
      const path = `/anime/${raw}/${base}/${sourceLang}/episode-${index}/`;
      const html = await fetchPage(path, 12000);
      if (!html || !/ep-page|epLecteurSelect|<html[\s>]/i.test(html)) {
        throw new Error(`AnimoFlix : page d'épisode introuvable (${path})`);
      }
      const embeds = parseEmbedUrls(html);
      if (!embeds.length) return [];

      // Meilleur effort : les lecteurs HLS connus exposent parfois un .m3u8 direct.
      const hlsByUrl: Record<string, string> = {};
      await Promise.all(
        embeds.filter(isHlsHost).map(async (url) => {
          const embed = await getText(url, ANIMOFLIX_REFERER, 6000);
          const hls = parseHlsUrl(embed.text, url);
          if (hls) {
            const absolute = absoluteUrl(hls, url);
            if (absolute) hlsByUrl[url] = absolute;
          }
        }),
      );
      return buildStreams(embeds, lang, hlsByUrl);
    });
  },

  async probe(): Promise<string> {
    const html = await fetchPage("/", 12000);
    const sections = parseHomeSections(html);
    const cards = sections.length ? sections.flatMap((s) => s.items) : parseHomeCards(html);
    if (!cards.length) throw new Error("AnimoFlix : aucune carte sur l'accueil");
    return `${cards.length} cartes`;
  },
};
