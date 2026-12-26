import { SOURCES, sourceSlug } from "./sources";
import type { AnimeCard, AnimeDetails, ScanChapter } from "./types";

/** Parseurs purs du HTML Sushiscan : aucun réseau, testables sur fixtures. */
export const SUSHISCAN_BASE = SOURCES.sushiscan.url;
export const SUSHISCAN_REFERER = `${SUSHISCAN_BASE}/`;

export interface SushiscanCard extends AnimeCard {
  source: "sushiscan";
}

export interface SushiscanSeries extends AnimeDetails {
  source: "sushiscan";
  genres: string[];
  info: Record<string, string>;
}

export interface BsxCard {
  card: SushiscanCard;
  caption: string;
}

export interface ChapterLink {
  number: number;
  url: string;
}

const ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&quot;": '"',
  "&apos;": "'",
  "&lt;": "<",
  "&gt;": ">",
  "&rsquo;": "’",
  "&lsquo;": "‘",
  "&ldquo;": "“",
  "&rdquo;": "”",
  "&laquo;": "«",
  "&raquo;": "»",
  "&hellip;": "…",
  "&ndash;": "–",
  "&mdash;": "—",
  "&copy;": "©",
  "&eacute;": "é",
  "&egrave;": "è",
  "&ecirc;": "ê",
  "&euml;": "ë",
  "&agrave;": "à",
  "&acirc;": "â",
  "&ccedil;": "ç",
  "&icirc;": "î",
  "&iuml;": "ï",
  "&ocirc;": "ô",
  "&ugrave;": "ù",
  "&ucirc;": "û",
};

/** Décode les entités HTML courantes (nommées et numériques), dont `&amp;`. */
export function decodeEntities(value: string): string {
  return value
    .replace(/&(?:[a-z][a-z0-9]+|#\d+|#x[0-9a-f]+);/gi, (entity) => {
      if (ENTITIES[entity.toLowerCase()]) return ENTITIES[entity.toLowerCase()];
      if (entity.startsWith("&#x") || entity.startsWith("&#X")) {
        const code = Number.parseInt(entity.slice(3, -1), 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : entity;
      }
      if (entity.startsWith("&#")) {
        const code = Number.parseInt(entity.slice(2, -1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : entity;
      }
      return entity;
    })
    .replace(/&amp;/gi, "&");
}

/** Texte affichable : retire balises/script/styles, décode les entités, normalise les espaces. */
export function cleanText(value: unknown): string {
  return decodeEntities(
    String(value ?? "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

export function absolute(value: string): string {
  const v = value.trim();
  if (/^https?:\/\//i.test(v)) return v;
  if (v.startsWith("//")) return `https:${v}`;
  if (!v) return "";
  try {
    return new URL(v, SUSHISCAN_BASE).toString();
  } catch {
    return v;
  }
}

export function titleFromSlug(slug: string): string {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function genreSlug(genre: string): string {
  return genre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const seriesUrl = (raw: string) => `${SUSHISCAN_BASE}/catalogue/${encodeURIComponent(raw)}/`;
export const chapterUrl = (raw: string, chapter: number) =>
  `${SUSHISCAN_BASE}/${encodeURIComponent(raw)}-chapitre-${Math.floor(chapter)}/`;

function rawSlugFromUrl(href: string): string {
  return decodeURIComponent((href.match(/\/catalogue\/([^/?#]+)/i) || [])[1] || "");
}

function attr(tag: string, name: string): string {
  const m = tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`, "i"));
  return m ? decodeEntities(m[1]) : "";
}

function makeCard(raw: string, title: string, image: string, caption = ""): SushiscanCard {
  const img = absolute(image);
  const card: SushiscanCard = {
    source: "sushiscan",
    slug: sourceSlug("sushiscan", raw),
    title: cleanText(title) || titleFromSlug(raw),
    image: img,
    banner: img,
  };
  if (caption) card.caption = caption;
  return card;
}

/** Blocs `.bsx` (accueil, recherche, catalogue, genre), en évitant le débordement sur la suite. */
const BSX_BLOCK =
  /<div\s+class=["'][^"']*\bbsx\b[^"']*["']>([\s\S]*?)(?=<div\s+class=["'][^"']*\bbsx\b[^"']*["']>|<div\s+class=["'][^"']*\b(?:hpage|pagination)\b[^"']*["']>|<div\s+id=["']sidebar["']|$)/gi;

/** Cartes `.bsx` avec leur légende (`Chapitre 1180`, `Volume 1`, `Ch. 392`). */
export function parseCardsWithCaptions(html: string): BsxCard[] {
  const out: BsxCard[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(BSX_BLOCK)) {
    const block = m[1];
    const href = (block.match(/\bhref=["']([^"']*\/catalogue\/[^"']+)["']/i) || [])[1] || "";
    const raw = rawSlugFromUrl(href);
    if (!raw || seen.has(raw)) continue;

    const imgTag = (block.match(/<img\b[^>]*>/i) || [])[0] || "";
    const image = attr(imgTag, "src");
    if (!image) continue;

    const firstAnchor = (block.match(/<a\b[^>]*>/i) || [])[0] || "";
    const tt = (block.match(
      /<div[^>]*\bclass=["'][^"']*\btt\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
    ) || [])[1];
    const title =
      attr(firstAnchor, "title") || cleanText(tt) || attr(imgTag, "title") || titleFromSlug(raw);

    const epxs = (block.match(
      /<div[^>]*\bclass=["'][^"']*\bepxs\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
    ) || [])[1];
    const fivchap = (block.match(
      /<span[^>]*\bclass=["'][^"']*\bfivchap\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i,
    ) || [])[1];
    let caption = cleanText(epxs || fivchap);
    caption = caption.replace(/^Ch\.\s*(\d+)/i, "Chapitre $1");

    seen.add(raw);
    out.push({ card: makeCard(raw, title, image), caption });
  }
  return out;
}

export function parseCards(html: string): SushiscanCard[] {
  return parseCardsWithCaptions(html).map((entry) => entry.card);
}

/** Liste alphabétique `<a class="series" href="...catalogue/...">` (mode liste / catalogue). */
export function parseSeriesLinks(html: string): SushiscanCard[] {
  const out: SushiscanCard[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(
    /<a\s+class=["']series["']\s+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
  )) {
    const raw = rawSlugFromUrl(m[1]);
    if (!raw || seen.has(raw)) continue;
    const imgTag = (m[2].match(/<img\b[^>]*>/i) || [])[0] || "";
    const image = attr(imgTag, "src");
    if (!image) continue;
    const title = attr(imgTag, "title") || cleanText(m[2]) || titleFromSlug(raw);
    seen.add(raw);
    out.push(makeCard(raw, title, image));
  }
  return out;
}

/** Vrai si la page annonce une page suivante (`?page=N` ou `/page/N/`). */
export function hasNextPage(html: string, page: number): boolean {
  const next = page + 1;
  const zones = [
    ...html.matchAll(
      /<div\s+class=["'][^"']*\b(?:hpage|pagination)\b[^"']*["']>([\s\S]*?)<\/div>/gi,
    ),
  ]
    .map((m) => m[1])
    .join(" ");
  const scope = zones || html;
  const query = new RegExp(`(?:[?&;]|&amp;)page(?:=|%3D)${next}(?![0-9])`);
  const path = new RegExp(`/page/${next}/?(?![0-9])`);
  return query.test(scope) || path.test(scope);
}

/** Chapitres `Chapitre N` de la liste SSR (les `Volume N` sont ignorés), triés croissants. */
export function parseChapterLinks(html: string): ChapterLink[] {
  const out = new Map<number, string>();
  for (const m of html.matchAll(/<li\b[^>]*\bdata-num=["']([^"']+)["'][^>]*>([\s\S]*?)<\/li>/gi)) {
    const label = cleanText(m[1]);
    const body = m[2];
    const href = (body.match(/\bhref=["']([^"']+)["']/i) || [])[1] || "";
    const number = Number((label.match(/(\d+)/) || href.match(/-chapitre-(\d+)/i) || [])[1]);
    if (!Number.isFinite(number) || number < 1) continue;
    if (!/chapitre/i.test(label) && !/-chapitre-\d+/i.test(href)) continue;
    if (!out.has(number)) out.set(number, absolute(href));
  }
  return [...out.entries()].sort((a, b) => a[0] - b[0]).map(([number, url]) => ({ number, url }));
}

export function parseScanChapters(html: string): ScanChapter[] {
  return parseChapterLinks(html).map(({ number }) => ({ number, pages: 0 }));
}

/** Fiche série complète : carte, description, genres, infos et chapitres. */
export function parseSeriesPage(html: string, raw = ""): SushiscanSeries {
  const titleMatch =
    html.match(/<h1\b[^>]*\bclass=["'][^"']*\bentry-title\b[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i) ||
    html.match(/<h1\b[^>]*\bitemprop=["']name["'][^>]*>([\s\S]*?)<\/h1>/i);
  const title = cleanText(titleMatch?.[1]);

  const thumb =
    (html.match(/<div\b[^>]*\bclass=["'][^"']*\bthumb\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) ||
      [])[1] || "";
  const imgTags = [...thumb.matchAll(/<img\b[^>]*>/gi), ...html.matchAll(/<img\b[^>]*>/gi)].map(
    (m) => m[0],
  );
  const coverTag = imgTags.find((tag) => /\bwp-post-image\b/i.test(tag)) || imgTags[0] || "";
  const image = attr(coverTag, "src");

  const descriptionBlock = (html.match(
    /<div\b[^>]*\bclass=["'][^"']*\bentry-content-single\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
  ) || html.match(/<div\b[^>]*\bitemprop=["']description["'][^>]*>([\s\S]*?)<\/div>/i))?.[1];

  const genresBlock =
    (html.match(
      /<div\b[^>]*\bclass=["'][^"']*\bseriestugenre\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
    ) || [])[1] || "";
  const genres = [...genresBlock.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)]
    .map((m) => cleanText(m[1]))
    .filter(Boolean);

  const info: Record<string, string> = {};
  const table =
    (html.match(
      /<table\b[^>]*\bclass=["'][^"']*\binfotable\b[^"']*["'][^>]*>([\s\S]*?)<\/table>/i,
    ) || [])[1] || "";
  for (const row of table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => cleanText(c[1]));
    if (cells.length >= 2 && cells[0]) info[cells[0]] = cells[1];
  }

  const slugRaw =
    raw ||
    rawSlugFromUrl((html.match(/\bhref=["']([^"']*\/catalogue\/[^"']+)["']/i) || [])[1] || "");
  return {
    ...makeCard(slugRaw, title || titleFromSlug(slugRaw), image),
    source: "sushiscan",
    description: cleanText(descriptionBlock || ""),
    genres,
    info,
    seasons: [{ base: "scan", label: "Scans", langs: ["vf"], kind: "scan" }],
  };
}

/** Extrait l'objet JSON passé à `ts_reader.run(...)` en respectant les chaînes échappées. */
export function extractReaderJson(html: string): unknown | null {
  const marker = "ts_reader.run(";
  const start = html.indexOf(marker);
  if (start < 0) return null;
  let i = start + marker.length;
  while (i < html.length && /\s/.test(html[i])) i++;
  if (html[i] !== "{") return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (; i < html.length; i++) {
    const c = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start + marker.length, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/** URLs absolues des planches, toutes sources du lecteur confondues. */
export function parseScanPages(html: string): string[] {
  const data = extractReaderJson(html) as
    { sources?: Array<{ images?: unknown }> } | null | undefined;
  const urls = new Set<string>();
  for (const source of Array.isArray(data?.sources) ? data!.sources! : []) {
    if (!Array.isArray(source?.images)) continue;
    for (const image of source.images) {
      if (typeof image !== "string") continue;
      const url = absolute(image);
      if (url) urls.add(url);
    }
  }
  return [...urls];
}
