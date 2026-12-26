import { SOURCES, sourceSlug } from "./sources";
import type { AnimeCard, AnimeDetails, ScanChapter, Season } from "./types";

/** Parseurs purs du HTML Next.js de Poseidon Scans : aucun réseau, testables sur fixtures. */
export const POSEIDON_BASE = SOURCES.poseidon.url;
export const POSEIDON_REFERER = `${POSEIDON_BASE}/`;

export interface PoseidonCard extends AnimeCard {
  source: "poseidon";
}

export interface PoseidonSeries extends AnimeDetails {
  source: "poseidon";
  genres: string[];
  chapters: ScanChapter[];
}

export const SCAN_SEASON: Season = {
  base: "scan",
  label: "Scans",
  langs: ["vf"],
  kind: "scan",
};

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
  "&eacute;": "é",
  "&egrave;": "è",
  "&ecirc;": "ê",
  "&euml;": "ë",
  "&agrave;": "à",
  "&aacute;": "á",
  "&acirc;": "â",
  "&ccedil;": "ç",
  "&icirc;": "î",
  "&iuml;": "ï",
  "&ocirc;": "ô",
  "&ugrave;": "ù",
  "&ucirc;": "û",
  "&uuml;": "ü",
};

/** Décode les entités HTML courantes (nommées et numériques), dont `&amp;`. */
export function decodeEntities(value: string): string {
  return value
    .replace(/&(?:[a-z][a-z0-9]+|#\d+|#x[0-9a-f]+);/gi, (entity) => {
      const key = entity.toLowerCase();
      if (ENTITIES[key]) return ENTITIES[key];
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

/** Texte affichable : retire balises, décode les entités, normalise les espaces. */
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
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  if (v.startsWith("//")) return `https:${v}`;
  try {
    return new URL(v, POSEIDON_BASE).toString();
  } catch {
    return v;
  }
}

export function titleFromSlug(slug: string): string {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export const coverUrl = (raw: string) =>
  `${POSEIDON_BASE}/api/covers/${encodeURIComponent(raw)}.webp`;
export const seriesUrl = (raw: string) => `${POSEIDON_BASE}/serie/${encodeURIComponent(raw)}`;
export const chapterUrl = (raw: string, chapter: number | string) =>
  `${seriesUrl(raw)}/chapter/${chapter}`;

/** Décode un littéral de chaîne JS tel qu'écrit dans `self.__next_f.push([1,"..."])`. */
function decodeJsLiteral(raw: string): string {
  try {
    return JSON.parse(raw) as string;
  } catch {
    return raw.slice(1, -1).replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/g, (_, e: string) => {
      if (e === "n") return "\n";
      if (e === "r") return "\r";
      if (e === "t") return "\t";
      if (/^u[0-9a-fA-F]{4}$/.test(e)) return String.fromCharCode(Number.parseInt(e.slice(1), 16));
      if (/^x[0-9a-fA-F]{2}$/.test(e)) return String.fromCharCode(Number.parseInt(e.slice(1), 16));
      return e;
    });
  }
}

/** Décode un contenu de chaîne JSON déjà délimitée par des guillemets (`\"`, `\/`, `\n`). */
function unquoteJson(raw: string): string {
  try {
    return JSON.parse(`"${raw}"`) as string;
  } catch {
    return raw.replace(/\\(["\\/])/g, "$1").replace(/\\n/g, "\n");
  }
}

/** Concatène les morceaux du payload RSC (React Server Components) injectés dans le HTML. */
export function rscPayload(html: string): string {
  let out = "";
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) {
    out += decodeJsLiteral(m[1]);
  }
  return out;
}

/** Blocs JSON-LD `<script type="application/ld+json">` décodés. */
export function jsonLdBlocks(html: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const m of html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      const parsed: unknown = JSON.parse(m[1].trim());
      if (parsed && typeof parsed === "object") out.push(parsed as Record<string, unknown>);
    } catch {
      // JSON-LD invalide : on ignore.
    }
  }
  return out;
}

function cleanCardTitle(value: string): string {
  return cleanText(value)
    .replace(/^(?:Couverture de|Lire)\s+/i, "")
    .replace(/\s+scan\s+VF$/i, "")
    .replace(/\s+character$/i, "")
    .trim();
}

function makeCard(raw: string, title: string): PoseidonCard {
  const image = coverUrl(raw);
  return {
    source: "poseidon",
    slug: sourceSlug("poseidon", raw),
    title: cleanText(title) || titleFromSlug(raw),
    image,
    banner: image,
  };
}

/** Cartes `/serie/<slug>` de l'accueil, `/populaires`, `/recherche` ou `/series`, dédupliquées par slug. */
export function parseCards(html: string): PoseidonCard[] {
  const rsc = rscPayload(html);
  const rscTitles = new Map<string, string>();
  for (const m of rsc.matchAll(/"title":"((?:[^"\\]|\\.)*)"\s*,\s*"slug":"([a-z0-9-]+)"/g)) {
    const title = cleanText(unquoteJson(m[1]));
    if (title && title.length <= 120 && !/\bcharacter\b/i.test(title)) rscTitles.set(m[2], title);
  }

  const cards = new Map<string, PoseidonCard>();
  for (const m of html.matchAll(
    /<a\b([^>]*\bhref="\/serie\/([a-z0-9-]+)"[^>]*)>([\s\S]*?)<\/a>/gi,
  )) {
    const attrs = m[1];
    const raw = m[2];
    const body = m[3];
    let title = "";
    const heading = body.match(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/i);
    if (heading) title = cleanCardTitle(heading[1]);
    if (!title) {
      const img = body.match(/<img\b[^>]*\balt="([^"]*)"/i);
      if (img) title = cleanCardTitle(img[1]);
    }
    if (!title) {
      const attrTitle = attrs.match(/\btitle="([^"]*)"/i);
      if (attrTitle) title = cleanCardTitle(attrTitle[1]);
    }
    if (!title) title = rscTitles.get(raw) ?? "";
    if (!cards.has(raw)) cards.set(raw, makeCard(raw, title));
  }
  // Les cartes de la page d'accueil sont aussi décrites dans le payload RSC.
  for (const [raw, title] of rscTitles) {
    if (!cards.has(raw)) cards.set(raw, makeCard(raw, title));
  }
  return [...cards.values()];
}

/** Genres présents sur une fiche (`/genres/<slug>`). */
export function parseGenres(html: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/href="\/genres\/([^"#?]+)"/gi)) {
    const genre = cleanText(decodeURIComponent(m[1]));
    const key = genre.toLowerCase();
    if (genre && !seen.has(key)) {
      seen.add(key);
      out.push(genre);
    }
  }
  return out;
}

/** Numéro de page maximal annoncé par la pagination SSR du catalogue. */
export function parseMaxPage(html: string): number {
  let max = 1;
  for (const m of html.matchAll(/[?&]page=(\d+)/g)) {
    const n = Number.parseInt(m[1], 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return max;
}

/** Numéros de chapitres d'une fiche, dédupliqués et triés par ordre croissant. */
export function parseScanChapters(html: string, raw?: string): ScanChapter[] {
  const numbers = new Map<number, true>();
  const pattern = /href="\/serie\/([a-z0-9-]+)\/chapter\/([0-9]+(?:\.[0-9]+)?)"/gi;
  for (const m of html.matchAll(pattern)) {
    if (raw && m[1] !== raw) continue;
    const n = Number(m[2]);
    if (Number.isFinite(n)) numbers.set(n, true);
  }
  return [...numbers.keys()].sort((a, b) => a - b).map((number) => ({ number, pages: 0 }));
}

/** Nombre de planches annoncé dans le JSON-LD d'un chapitre. */
export function parsePageCount(html: string): number {
  for (const block of jsonLdBlocks(html)) {
    if (typeof block.numberOfPages === "number" && block.numberOfPages > 0) {
      return block.numberOfPages;
    }
  }
  const m = html.match(/"numberOfPages"\s*:\s*(\d+)/);
  return m ? Number.parseInt(m[1], 10) : 0;
}

/**
 * Planches d'un chapitre, dans l'ordre `order` du payload RSC, en URL absolues.
 * Lève une erreur si le HTML ne contient aucune planche exploitable.
 */
export function parseScanPages(html: string, context = "chapitre"): string[] {
  const sources = [rscPayload(html), html];
  const found: { url: string; order: number }[] = [];
  const seen = new Set<string>();
  for (const text of sources) {
    const pattern = /"originalUrl":"((?:[^"\\]|\\.)*)"(?:\s*,\s*"order":(\d+))?/g;
    for (const m of text.matchAll(pattern)) {
      const path = unquoteJson(m[1]);
      const url = absolute(path);
      if (!/^https?:\/\//i.test(url) || !url.includes("/api/chapters/") || seen.has(url)) continue;
      seen.add(url);
      found.push({ url, order: m[2] ? Number.parseInt(m[2], 10) : found.length });
    }
    if (found.length) break;
  }
  if (!found.length) throw new Error(`Poseidon Scans : aucune planche trouvée pour ${context}`);
  return found.sort((a, b) => a.order - b.order).map((item) => item.url);
}

function parseDescription(html: string): string {
  for (const block of jsonLdBlocks(html)) {
    if (block["@type"] === "ComicSeries" && typeof block.description === "string") {
      return cleanText(block.description);
    }
  }
  const rsc = rscPayload(html);
  const manga = rsc.match(
    /"manga":\{"id":"[^"]+","title":"[^"]+","slug":"[^"]+","description":"((?:[^"\\]|\\.)*)"/,
  );
  if (manga) return cleanText(unquoteJson(manga[1]));
  const meta = html.match(/<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i);
  if (meta) return cleanText(meta[1]);
  return "";
}

function parseTitle(html: string, raw: string): string {
  const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1 && cleanText(h1[1])) return cleanText(h1[1]);
  for (const block of jsonLdBlocks(html)) {
    if (
      block["@type"] === "ComicSeries" &&
      typeof block.name === "string" &&
      cleanText(block.name)
    ) {
      return cleanText(block.name);
    }
  }
  const docTitle = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  if (docTitle) {
    const cleaned = cleanText(docTitle[1])
      .replace(/\s*VF\s*—\s*Lire le scan FR en ligne\s*\|\s*Poseidon Scans\s*$/i, "")
      .replace(/\s*\|\s*Poseidon Scans\s*$/i, "")
      .trim();
    if (cleaned) return cleaned;
  }
  const rsc = rscPayload(html).match(new RegExp(`"title":"((?:[^"\\\\]|\\\\.)*)","slug":"${raw}"`));
  if (rsc) return cleanText(unquoteJson(rsc[1]));
  return titleFromSlug(raw);
}

/** Fiche complète d'une série Poseidon (description, visuels, genres, chapitres). */
export function parseSeries(html: string, raw: string): PoseidonSeries {
  const title = parseTitle(html, raw);
  const description = parseDescription(html);
  const chapters = parseScanChapters(html, raw);
  if (!/<title\b/i.test(html) || (!description && !chapters.length)) {
    throw new Error(`Poseidon Scans : fiche invalide pour « ${raw} »`);
  }
  const og = html.match(/<meta\b[^>]*property=["']og:image["'][^>]*content=["']([^"']*)["']/i);
  const image = absolute(og ? decodeEntities(og[1]) : "") || coverUrl(raw);
  return {
    source: "poseidon",
    slug: sourceSlug("poseidon", raw),
    title,
    image,
    banner: image,
    description,
    genres: parseGenres(html),
    seasons: [{ ...SCAN_SEASON }],
    chapters,
  };
}

/** Normalise un titre ou slug pour la recherche (accents et ponctuation ignorés). */
export function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Correspondance souple : tous les mots de la requête doivent figurer dans le titre ou le slug. */
export function matchesQuery(card: AnimeCard, query: string): boolean {
  const haystack = normalize(`${card.title} ${card.slug.replace(/^ps:/, "")}`);
  return normalize(query)
    .split(" ")
    .filter(Boolean)
    .every((token) => haystack.includes(token));
}
