import { parseEpisodeId } from "./format";
import { sourceSlug } from "./sources";
import type {
  AnimeCard,
  AnimeDetails,
  CatalogueSort,
  Episode,
  HomeSection,
  Lang,
  ScanChapter,
  Season,
  StreamSource,
} from "./types";

/** Racine et référent nécessaires aux images s2.animoflix.com et aux lecteurs. */
export const ANIMOFLIX_BASE = "https://animoflix.to";
export const ANIMOFLIX_REFERER = `${ANIMOFLIX_BASE}/`;

const SOURCE = "animoflix" as const;
const SLUG_RE = /^[a-z0-9-]+$/i;
const BASE_RE = /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i;

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  eacute: "é",
  egrave: "è",
  ecirc: "ê",
  eaute: "ë",
  aacute: "á",
  agrave: "à",
  acirc: "â",
  aring: "å",
  ccedil: "ç",
  iacute: "í",
  igrave: "ì",
  icirc: "î",
  oacute: "ó",
  ograve: "ò",
  ocirc: "ô",
  uacute: "ú",
  ugrave: "ù",
  ucirc: "û",
  uuml: "ü",
  laquo: "«",
  raquo: "»",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  deg: "°",
  oe: "œ",
  OE: "Œ",
};

/** Décodage des entités HTML usuelles et numériques (``&#039;``, ``&#x27;``…). */
export function decodeEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n =
        code[1] === "x" || code[1] === "X"
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return NAMED_ENTITIES[code] ?? match;
  });
}

/** Texte lisible d'un fragment HTML (sans balises, entités décodées). */
export function cleanText(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/** Résout une adresserelative ou absolue du site. */
export function absoluteUrl(src: string, base = ANIMOFLIX_BASE): string {
  const value = src.trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("//")) return `https:${value}`;
  return `${base.replace(/\/$/, "")}/${value.replace(/^\//, "")}`;
}

export function coverUrl(raw: string): string {
  return `${ANIMOFLIX_BASE}/covers/${encodeURIComponent(raw)}.webp`;
}

function humanizeSlug(raw: string): string {
  return raw
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

/** Carte normalisée : slug préfixé `af:`, même image en vignette et en bannière. */
export function makeCard(raw: string, title: string, image?: string, caption?: string): AnimeCard {
  const cover = image ? absoluteUrl(image) : coverUrl(raw);
  const card: AnimeCard = {
    slug: sourceSlug(SOURCE, raw),
    title: cleanText(title) || humanizeSlug(raw),
    image: cover,
    banner: cover,
    source: SOURCE,
  };
  if (caption) card.caption = cleanText(caption);
  return card;
}

function dedupeCards(items: AnimeCard[]): AnimeCard[] {
  const seen = new Set<string>();
  return items.filter((c) => {
    if (seen.has(c.slug)) return false;
    seen.add(c.slug);
    return true;
  });
}

function firstImgSrc(fragment: string): string {
  const img = /<img\b[^>]*>/i.exec(fragment)?.[0] ?? "";
  return /\b(?:src|data-src)\s*=\s*["']([^"']+)["']/i.exec(img)?.[1] ?? "";
}

function slugFromHref(href: string): string {
  const m = /\/anime\/([a-z0-9-]+)(?:\/|$)/i.exec(href);
  return m?.[1] ?? "";
}

function cardCaption(fragment: string): string | undefined {
  const m = /<span class="info-text[^"]*">([^<]+)<\/span>/g;
  let info: string | undefined;
  for (const hit of fragment.matchAll(m)) {
    const text = cleanText(hit[1]);
    if (/saison|chapitre|épisode|episode/i.test(text)) info = text;
  }
  if (/class="badge-text">\s*Scan\b/i.test(fragment) && !info) return "Scan";
  return info;
}

/** Cartes d'une rangée de l'accueil (`.card-base`). */
export function parseHomeCards(html: string): AnimeCard[] {
  const cards: AnimeCard[] = [];
  const re = /<div class="card-base[^"]*">\s*<a\s+href="([^"]+)"([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(re)) {
    const raw = slugFromHref(m[1]);
    if (!SLUG_RE.test(raw)) continue;
    const title =
      /<h2 class="card-title">([\s\S]*?)<\/h2>/i.exec(m[2])?.[1] ??
      /\balt="([^"]+)"/i.exec(firstImgSrc(m[2]))?.[1] ??
      "";
    cards.push(makeCard(raw, title, firstImgSrc(m[2]), cardCaption(m[2])));
  }
  return dedupeCards(cards);
}

/** Rangées éditoriales de l'accueil, telles qu'elles apparaissent sur le site. */
export function parseHomeSections(html: string): HomeSection[] {
  const sections: HomeSection[] = [];
  const chunks = html.split(/<div class="section"(?:\s[^>]*)?>/i).slice(1);
  for (const chunk of chunks) {
    const titleMatch = /<h1 class="slider-title">([\s\S]*?)<\/h1>/i.exec(chunk);
    if (!titleMatch) continue;
    const items = parseHomeCards(chunk);
    if (!items.length) continue;
    const title = cleanText(titleMatch[1]);
    const sliderId = /<div class="slider-container-new"[^>]*id="([^"]+)"/i.exec(chunk)?.[1];
    const key = (sliderId || title)
      .replace(/([a-z])([A-Z])/g, "$1-$2")
      .replace(/[^a-z0-9]+/gi, "-")
      .toLowerCase()
      .replace(/^-|-$/g, "");
    sections.push({ id: `animoflix-${key || "section"}`, title, items });
  }
  return sections;
}

/** Cartes de la grille du catalogue (`.cat-card`). */
export function parseCatalogueCards(html: string): AnimeCard[] {
  const cards: AnimeCard[] = [];
  const re = /<a\s+href="(\/anime\/[a-z0-9-]+\/)"\s+class="cat-card-link"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(re)) {
    const raw = slugFromHref(m[1]);
    if (!SLUG_RE.test(raw)) continue;
    const title = /<h2 class="cat-title">([\s\S]*?)<\/h2>/i.exec(m[2])?.[1] ?? "";
    cards.push(makeCard(raw, title, firstImgSrc(m[2])));
  }
  return dedupeCards(cards);
}

/** Réponse JSON de `/search-autocomplete.php?q=`. */
export function parseAutocomplete(text: string): AnimeCard[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const cards: AnimeCard[] = [];
  for (const entry of data) {
    if (!entry || typeof entry !== "object") continue;
    const { slug, title, cover } = entry as Record<string, unknown>;
    if (typeof slug !== "string" || !SLUG_RE.test(slug)) continue;
    const image =
      typeof cover === "string" && cover
        ? /^https?:\/\//i.test(cover) || cover.startsWith("/")
          ? cover
          : `/covers/${cover}`
        : "";
    cards.push(makeCard(slug, typeof title === "string" ? title : "", image));
  }
  return dedupeCards(cards);
}

/** Saisons anime et rubrique Scans d'une fiche `/anime/<slug>/`. */
export function parseSeasonLinks(html: string): Season[] {
  const seasons: Season[] = [];
  const seen = new Set<string>();
  const re = /<a\s+class="season-card"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(re)) {
    const href = m[1];
    const base = /\/anime\/[a-z0-9-]+\/([^/]+)\/?$/i.exec(href)?.[1] ?? "";
    if (!BASE_RE.test(base) || base.toLowerCase() === "scan" || seen.has(base)) continue;
    seen.add(base);
    const label =
      cleanText(/<p class="season-card-title">([\s\S]*?)<\/p>/i.exec(m[2])?.[1] ?? "") ||
      cleanText(/\btitle="Voir\s+([^"]+)"/i.exec(m[0])?.[1] ?? "") ||
      humanizeSlug(base);
    seasons.push({ base, label, langs: ["vostfr", "vf"], kind: "anime" });
  }
  // Repli sur des liens de saison plus simples si le balisage change.
  if (!seasons.length) {
    const simple = /href="\/anime\/[a-z0-9-]+\/([a-z0-9_-]+)\/"/gi;
    for (const m of html.matchAll(simple)) {
      const base = m[1];
      if (!BASE_RE.test(base) || /^(scan|vf|vostfr|va)$/i.test(base) || seen.has(base)) continue;
      seen.add(base);
      seasons.push({ base, label: humanizeSlug(base), langs: ["vostfr", "vf"], kind: "anime" });
    }
  }
  if (/class="scan-card"/i.test(html) || /\/anime\/[a-z0-9-]+\/scan\/vf\//i.test(html)) {
    seasons.unshift({ base: "scan", label: "Scans", langs: ["vf"], kind: "scan" });
  }
  return seasons;
}

/** Fiche complète : titre, couverture, synopsis et saisons. */
export function parseSeries(html: string, raw: string): AnimeDetails {
  const title =
    cleanText(/<h1 class="hero-title">([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? "") ||
    cleanText(/<meta property="og:title" content="([^"]+)"/i.exec(html)?.[1] ?? "");
  const heroImg = /<div class="hero-bg">([\s\S]*?)<\/div>/i.exec(html)?.[1] ?? "";
  const cover = firstImgSrc(heroImg) || /\bsrc="([^"]*\/covers\/[^"]+)"/i.exec(html)?.[1] || "";
  const synopsis = cleanText(
    /<div class="synopsis-inner"[^>]*>([\s\S]*?)<\/div>/i.exec(html)?.[1] ?? "",
  );
  const og = cleanText(
    /<meta property="og:description" content="([^"]+)"/i.exec(html)?.[1] ?? "",
  ).replace(/…$/, "");
  const description = synopsis || og;
  return {
    ...makeCard(raw, title, cover),
    description,
    seasons: parseSeasonLinks(html),
  };
}

/** Construit les identifiants `af:<slug>:<base>/<lang>:<index>` d'une page de saison. */
export function parseEpisodes(html: string, raw: string, base: string): Episode[] {
  if (!SLUG_RE.test(raw) || !BASE_RE.test(base)) return [];
  const prefix = new RegExp(
    `(?:https?:\\/\\/[^"']*)?\\/anime\\/${raw}\\/${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\/(vostfr|vf|va)\\/episode-(\\d+)\\/?`,
    "gi",
  );
  const found = new Map<number, { sub: boolean; dub: boolean }>();
  for (const m of html.matchAll(prefix)) {
    const number = Number(m[2]);
    if (!Number.isInteger(number) || number < 1) continue;
    const entry = found.get(number) ?? { sub: false, dub: false };
    if (m[1].toLowerCase() === "vostfr") entry.sub = true;
    if (m[1].toLowerCase() === "vf") entry.dub = true;
    found.set(number, entry);
  }
  // Ancienne présentation : un unique <select> d'épisodes avec onglets de langue.
  if (!found.size) {
    const sub = /\bid="tab-vostfr"|\bid="panel-vostfr"/i.test(html);
    const dub = /\bid="tab-vf"|\bid="panel-vf"/i.test(html);
    const re = /<option\b[^>]*value="(\d+)"[^>]*>\s*(?:Episode\s*)?\1\s*<\/option>/gi;
    for (const m of html.matchAll(re)) {
      const number = Number(m[1]);
      if (number >= 1) found.set(number, { sub, dub });
    }
  }
  return [...found.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([number, { sub, dub }]) => {
      const lang = sub ? "vostfr" : "vf";
      return {
        id: `${sourceSlug(SOURCE, raw)}:${base}/${lang}:${number}`,
        number,
        label: String(number),
        title: `Épisode ${number}`,
        sub,
        dub,
      };
    });
}

/** Numéros de chapitres d'une liste de scans, triés par ordre croissant. */
export function parseScanChapters(html: string): ScanChapter[] {
  const numbers = new Set<number>();
  for (const m of html.matchAll(/\/chapitre-(\d+)\/?/gi)) {
    const number = Number(m[1]);
    if (Number.isInteger(number) && number > 0) numbers.add(number);
  }
  return [...numbers].sort((a, b) => a - b).map((number) => ({ number, pages: 0 }));
}

/** Adresses absolues des planches d'un chapitre (`s2.animoflix.com/s2/scans/...`). */
export function parseScanPages(html: string): string[] {
  const urls = new Set<string>();
  const re =
    /["']((?:https?:)?\/\/(?:s2\.)?animoflix\.com\/s2\/scans\/[^"']+\.(?:jpe?g|png|webp))["']/gi;
  for (const m of html.matchAll(re)) {
    urls.add(absoluteUrl(m[1], "https://s2.animoflix.com"));
  }
  const pageNum = (url: string) => Number(/\/(\d+)\.(?:jpe?g|png|webp)$/i.exec(url)?.[1] ?? 0);
  return [...urls].sort((a, b) => pageNum(a) - pageNum(b));
}

/** Adresses des lecteurs intégrés (`<option value="https://...">`). */
export function parseEmbedUrls(html: string): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  const re = /<option\b([^>]*)>/gi;
  for (const m of html.matchAll(re)) {
    const value = /\bvalue\s*=\s*["'](https?:\/\/[^"']+)["']/i.exec(m[1])?.[1];
    if (!value || seen.has(value)) continue;
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") continue;
      seen.add(value);
      urls.push(value);
    } catch {
      // Lien mal formé : ignoré.
    }
  }
  return urls;
}

/** Meilleur effort : extrait un flux `.m3u8` de la page d'un lecteur. */
export function parseHlsUrl(html: string, pageUrl = ANIMOFLIX_BASE): string {
  const sources = /sources\s*:\s*\[[\s\S]{0,2000}?\bfile\s*:\s*["']([^"']+\.m3u8[^"']*)["']/i.exec(
    html,
  )?.[1];
  const direct = /\bfile\s*:\s*["']([^"']+\.m3u8[^"']*)["']/i.exec(html)?.[1];
  const bare = /["'](https?:\/\/[^"'\s<>]+\.m3u8[^"'\s<>]*)["']/i.exec(html)?.[1];
  return absoluteUrl(sources || direct || bare || "", pageUrl);
}

/** Filtre la carte « suivant » de la pagination du catalogue. */
export function hasNextCataloguePage(html: string, page: number): boolean {
  let max = page;
  for (const m of html.matchAll(/\bdata-page="(\d+)"/g)) {
    max = Math.max(max, Number(m[1]));
  }
  for (const m of html.matchAll(/[?&]page=(\d+)/g)) {
    max = Math.max(max, Number(m[1]));
  }
  return max > page;
}

/** Distance de recherche tolérant accents, apostrophes et tirets. */
function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function filterCards(cards: AnimeCard[], query: string): AnimeCard[] {
  const q = normalize(query);
  if (!q) return [];
  return cards.filter((c) => normalize(c.title).includes(q) || normalize(c.slug).includes(q));
}

/** Convertit les filtres de l'application en paramètres du catalogue AnimoFlix. */
export function catalogueQuery(
  page: number,
  filters: { genre?: string; type?: string; tri?: CatalogueSort } = {},
): string {
  const q = new URLSearchParams();
  const n = Math.max(1, Math.floor(page) || 1);
  if (n > 1) q.set("page", String(n));
  const genre = filters.genre?.trim().slice(0, 40);
  if (genre) q.set("genre", genre);
  const type =
    filters.type === "Scans"
      ? "scans"
      : filters.type === "Film"
        ? "film"
        : filters.type === "Anime"
          ? "serie"
          : "";
  if (type) q.set("type", type);
  if (filters.tri === "titre") q.set("sort", "az");
  return q.toString();
}

const HLS_HOSTS = ["ansembed.net", "asnembed.net", "vidmoly.to", "vidmoly.me", "voembed.net"];

export function isHlsHost(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return HLS_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

/** Construit la liste des flux à partir des lecteurs d'un épisode (hors réseau). */
export function buildStreams(
  embedUrls: string[],
  lang: Lang,
  hlsByUrl: Record<string, string> = {},
): StreamSource[] {
  return embedUrls
    .filter((url) => /^https?:\/\//i.test(url))
    .map((url) => {
      const host = new URL(url).hostname;
      const hls = hlsByUrl[url];
      return hls
        ? { kind: "hls" as const, url: proxied(hls, url), host, lang }
        : { kind: "iframe" as const, url, host, lang };
    });
}

export const proxied = (url: string, referer: string) =>
  `/api/proxy?u=${encodeURIComponent(url)}&r=${encodeURIComponent(referer)}`;

/** Vérifie qu'un identifiant d'épisode appartient bien à AnimoFlix. */
export function animoflixEpisodeId(id: string) {
  const parsed = parseEpisodeId(id);
  return parsed && parsed.source === SOURCE && parsed.index >= 1 ? parsed : null;
}
