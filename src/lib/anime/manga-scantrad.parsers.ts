import { SOURCES, sourceSlug } from "./sources";
import type { AnimeCard, AnimeDetails, ScanChapter } from "./types";

// Parseurs purs (HTML de Manga-Scantrad → données) : aucun réseau, testables sur fixtures.
// Le site utilise historiquement des cartes `.bsx` et, depuis fin 2026, `.page-item-detail`
// (accueil/catalogue) et `.tab-thumb` (recherche) ; les trois formats sont reconnus.

export const MS_SOURCE = "manga-scantrad" as const;
export const MS_BASE = SOURCES[MS_SOURCE].url;
export const MS_REFERER = `${MS_BASE}/`;
export const MS_STORAGE_HOST = "stockage.manga-scantrad.com";

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  nbsp: " ",
  quot: '"',
  apos: "'",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  ndash: "–",
  mdash: "—",
  eacute: "é",
  egrave: "è",
  ecirc: "ê",
  agrave: "à",
  ccedil: "ç",
  ugrave: "ù",
  ucirc: "û",
  icirc: "î",
  ocirc: "ô",
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code.startsWith("#x") || code.startsWith("#X")) {
      const n = Number.parseInt(code.slice(2), 16);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
    }
    if (code.startsWith("#")) {
      const n = Number.parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? whole;
  });
}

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

export function absolute(value: string, base = MS_BASE): string {
  const url = decodeEntities(value.trim());
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("//")) return `https:${url}`;
  try {
    return new URL(url, base).toString();
  } catch {
    return url;
  }
}

export function slugFromUrl(value: string): string {
  return (
    decodeEntities(value)
      .split(/[?#]/)[0]
      .match(/\/manga\/([^/]+)/i)?.[1]
      ?.toLowerCase() ?? ""
  );
}

export function titleFromSlug(raw: string): string {
  return raw.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Retire CSS/JS/commentaires avant de repérer les classes de cartes dans le HTML. */
function stripNonContent(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
}

function firstImage(chunk: string): string {
  const img = chunk.match(/<img\b[^>]*>/i)?.[0] ?? "";
  const src =
    img.match(/\b(?:data-src|data-mst-reader-src|src)\s*=\s*["']([^"']+)["']/i)?.[1] ?? "";
  return src ? absolute(src) : "";
}

function firstChapterCaption(chunk: string): string | undefined {
  const m =
    chunk.match(/<div[^>]*class=["'][^"']*\bepxs\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) ||
    chunk.match(/<span[^>]*\btitle=["']([^"']*\d[^"']*)["'][^>]*>/i) ||
    chunk.match(/<span[^>]*class=["'][^"']*\bchapter\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i) ||
    chunk.match(/<span[^>]*class=["'][^"']*\bchapter\b[^"']*["'][^>]*>([\s\S]*?)<\/a>/i);
  const label = cleanText(m?.[1]).replace(/\s+/g, " ");
  // Ne garder que les libellés de chapitre (« Chapitre 54 »), pas les dates ni les notes.
  return /chapitre\s*\d+|chapter\s*\d+|tome\s*\d+/i.test(label) ? label : undefined;
}

function pushCard(
  out: AnimeCard[],
  seen: Set<string>,
  raw: string,
  title: string,
  image: string,
  caption?: string,
) {
  if (!raw || seen.has(raw)) return;
  seen.add(raw);
  const slug = sourceSlug(MS_SOURCE, raw);
  out.push({
    slug,
    title: title || titleFromSlug(raw),
    image,
    banner: image,
    source: MS_SOURCE,
    ...(caption ? { caption } : {}),
  });
}

/** Anciennes cartes Madara `.bsx` : une seule ancre englobe image, titre et `.epxs`. */
function parseBsxCards(html: string, out: AnimeCard[], seen: Set<string>) {
  const re = /<div[^>]*class=["'][^"']*\bbsx\b[^"']*["'][^>]*>\s*<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const attrs = m[1];
    const inner = m[2];
    const raw = slugFromUrl(attrs.match(/\bhref=["']([^"']+)["']/i)?.[1] ?? "");
    if (!raw) continue;
    const title =
      cleanText(
        inner.match(/<div[^>]*class=["'][^"']*\btt\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1],
      ) ||
      cleanText(attrs.match(/\btitle=["']([^"']+)["']/i)?.[1]) ||
      cleanText(inner.match(/<img\b[^>]*\balt=["']([^"']+)["']/i)?.[1]) ||
      "";
    const image = firstImage(inner);
    pushCard(out, seen, raw, title, image, firstChapterCaption(inner));
  }
}

/** Cartes de liste actuelles `.page-item-detail` (accueil, genre, catalogue). */
function parseDetailCards(html: string, out: AnimeCard[], seen: Set<string>) {
  const parts = html.split(/<div[^>]*class=["'][^"']*\bpage-item-detail\b/i).slice(1);
  for (const chunk of parts) {
    const raw = slugFromUrl(chunk.match(/\bhref=["']([^"']*\/manga\/[^"']+)["']/i)?.[1] ?? "");
    if (!raw) continue;
    const title =
      cleanText(chunk.match(/<h\d[^>]*>[\s\S]*?<a\b[^>]*>([\s\S]*?)<\/a>/i)?.[1]) ||
      cleanText(chunk.match(/<a\b[^>]*\btitle=["']([^"']+)["'][^>]*>\s*<img/i)?.[1]) ||
      "";
    pushCard(out, seen, raw, title, firstImage(chunk), firstChapterCaption(chunk));
  }
}

/** Cartes de recherche `.c-tabs-item__content` / `.tab-thumb`. */
function parseTabCards(html: string, out: AnimeCard[], seen: Set<string>) {
  const parts = html.split(/<div[^>]*class=["'][^"']*\bc-tabs-item__content\b/i).slice(1);
  for (const chunk of parts) {
    const raw = slugFromUrl(chunk.match(/\bhref=["']([^"']*\/manga\/[^"']+)["']/i)?.[1] ?? "");
    if (!raw) continue;
    const title =
      cleanText(chunk.match(/<h\d[^>]*>\s*<a\b[^>]*>([\s\S]*?)<\/a>/i)?.[1]) ||
      cleanText(chunk.match(/\btitle=["']([^"']+)["'][^>]*>\s*<img/i)?.[1]) ||
      "";
    const caption =
      cleanText(
        chunk.match(
          /<span[^>]*class=["'][^"']*\bchapter\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i,
        )?.[1],
      ) || undefined;
    pushCard(out, seen, raw, title, firstImage(chunk), caption);
  }
}

export function parseCards(html: string): AnimeCard[] {
  if (!html) return [];
  const clean = stripNonContent(html);
  const out: AnimeCard[] = [];
  const seen = new Set<string>();
  parseBsxCards(clean, out, seen);
  parseDetailCards(clean, out, seen);
  parseTabCards(clean, out, seen);
  return out;
}

/** Vrai si la page annonce une page suivante (pagenavi, `<link rel="next">`, `?page=`…). */
export function hasNextPage(html: string, page: number): boolean {
  const next = page + 1;
  const clean = stripNonContent(html);
  if (
    new RegExp(`/page/${next}/?\\b`).test(clean) ||
    new RegExp(`(?:[?&;]|&amp;)(?:page|paged)(?:=|%3D)${next}\\b`).test(clean)
  ) {
    return true;
  }
  const nextRe = /<(?:link|a)\b[^>]*\brel=["']next["'][^>]*>/gi;
  let tag: RegExpExecArray | null;
  while ((tag = nextRe.exec(html))) {
    const href = decodeEntities(tag[0].match(/\bhref=["']([^"']+)["']/i)?.[1] ?? "");
    const num = href.match(/\/page\/(\d+)/)?.[1] ?? href.match(/[?&;]paged?=(\d+)/)?.[1];
    if (!num || Number(num) === next) return true;
  }
  return false;
}

const SITE_SUFFIX = /\s*(?:vf\s*)?\|\s*manga-scantrad\.com\s*$/i;

export function parseSeriesTitle(html: string, raw: string): string {
  const h1 = cleanText(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  if (h1 && !/manga-scantrad/i.test(h1)) return h1;
  const meta =
    html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i)?.[1] ||
    html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const title = cleanText(meta)
    .replace(SITE_SUFFIX, "")
    .replace(/\s+vf$/i, "")
    .trim();
  return title || titleFromSlug(raw);
}

function parseDescription(html: string): string {
  const blocks = [
    html.match(
      /<div[^>]*class=["'][^"']*\bentry-content\b[^"']*["'][^>]*itemprop=["']description["'][^>]*>([\s\S]*?)<\/div>/i,
    )?.[1],
    html.match(/<[^>]*itemprop=["']description["'][^>]*>([\s\S]*?)<\/div>/i)?.[1],
    html.match(
      /<div[^>]*class=["'][^"']*\bsummary__content\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
    )?.[1],
    html.match(
      /<div[^>]*class=["'][^"']*\bsummary_content\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
    )?.[1],
    html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i)?.[1],
    html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i)?.[1],
  ];
  return cleanText(blocks.find((b) => cleanText(b)));
}

function parseSeriesImage(html: string): string {
  const meta = html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i)?.[1];
  if (meta) return absolute(meta);
  const img =
    html.match(/<img\b[^>]*\bclass=["'][^"']*\bwp-post-image\b[^"']*["'][^>]*>/i)?.[0] ||
    html.match(
      /<div[^>]*class=["'][^"']*\bsummary_image\b[^"']*["'][^>]*>[\s\S]*?<img\b[^>]*>/i,
    )?.[0] ||
    "";
  return firstImage(img);
}

export interface MangaConfig {
  ajax_url?: string;
  base_url?: string;
  manga_id?: string;
}

/** `var manga = {...}` publié par `<script id="wp-manga-js-extra">`. */
export function parseMangaConfig(html: string): MangaConfig | null {
  const m =
    html.match(/var\s+manga\s*=\s*(\{[\s\S]*?\})\s*;/i) ||
    html.match(/<script[^>]*id=["']wp-manga-js-extra["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return null;
  try {
    const obj = JSON.parse(m[1].trim().replace(/;$/, "")) as unknown;
    return obj && typeof obj === "object" ? (obj as MangaConfig) : null;
  } catch {
    return null;
  }
}

export function parseSeriesPage(html: string, raw: string): AnimeDetails {
  const title = parseSeriesTitle(html, raw);
  const image = parseSeriesImage(html);
  const slug = sourceSlug(MS_SOURCE, raw);
  return {
    slug,
    title,
    image,
    banner: image,
    source: MS_SOURCE,
    description: parseDescription(html),
    seasons: [{ base: "scan", label: "Scans", langs: ["vf"], kind: "scan" }],
  };
}

/** Liste AJAX `<li class="wp-manga-chapter">` → chapitres triés croissants, `pages: 0`. */
export function parseChapterList(html: string): ScanChapter[] {
  const out = new Map<number, ScanChapter>();
  const re = /<li\b[^>]*class=["'][^"']*\bwp-manga-chapter\b[^"']*["'][^>]*>([\s\S]*?)<\/li>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const inner = m[1];
    const link = inner.match(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    const fromHref = decodeEntities(link[1]).match(/\/chapitre-(\d+)/i)?.[1];
    const fromText = cleanText(link[2]).match(/(\d+)/)?.[1];
    const number = Number.parseInt(fromHref || fromText || "", 10);
    if (!Number.isFinite(number) || number < 1 || out.has(number)) continue;
    out.set(number, { number, pages: 0 });
  }
  return [...out.values()].sort((a, b) => a.number - b.number);
}

/** Planches `stockage.manga-scantrad.com` d'une page de chapitre, dans l'ordre du document. */
export function parseScanPages(html: string): string[] {
  if (!html) return [];
  const scope =
    html.match(/<div[^>]*class=["'][^"']*\breading-content\b[^"']*["'][^>]*>([\s\S]*)/i)?.[1] ??
    html;
  const source = scope.replace(/\\\//g, "/");
  const urls: string[] = [];
  const seen = new Set<string>();
  const add = (value: string) => {
    const url = absolute(value);
    try {
      const host = new URL(url).hostname.toLowerCase();
      if (host !== MS_STORAGE_HOST && !host.endsWith(`.${MS_STORAGE_HOST}`)) return;
    } catch {
      return;
    }
    if (seen.has(url)) return;
    seen.add(url);
    urls.push(url);
  };

  const imgRe = /<img\b[^>]*>/gi;
  let img: RegExpExecArray | null;
  while ((img = imgRe.exec(source))) {
    const attrRe = /\b(data-src|data-mst-reader-src|data-original|src)\s*=\s*["']([^"']+)["']/gi;
    let attr: RegExpExecArray | null;
    while ((attr = attrRe.exec(img[0]))) add(attr[2]);
  }
  if (!urls.length) {
    const urlRe = /https?:\/\/stockage\.manga-scantrad\.com\/[^"'\s<>\\]+/gi;
    let u: RegExpExecArray | null;
    while ((u = urlRe.exec(source))) add(u[0]);
  }
  return urls;
}
