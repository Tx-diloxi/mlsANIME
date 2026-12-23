// Parseurs purs du HTML rendu par Toonaki (Next.js) : aucun réseau, testables sur fixtures.
// Le lecteur de chapitres demande un compte sur toonaki.com : on n'extrait donc que catalogue,
// fiches et chapitres, puis on renvoie à la source pour la lecture.

import { toonakiSlug } from "./sources";
import type { AnimeCard, ToonakiChapter, ToonakiSeries } from "./types";

const ENTITIES: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: " ",
  eacute: "é",
  egrave: "è",
  ecirc: "ê",
  agrave: "à",
  ucirc: "û",
  icirc: "î",
  ocirc: "ô",
  ccedil: "ç",
  times: "×",
  hellip: "…",
  laquo: "«",
  raquo: "»",
};

/** Décodes les entités HTML courantes (Next.js utilise beaucoup `&#x27;`). */
export function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m);
}

const clean = (value: string) => decodeEntities(value.replace(/<!--\s*-->/g, "")).trim();

const CARD_IMAGE = /<img\b[^>]*src="(https:\/\/cdn\.toonaki\.com\/webtoons\/[^"]+)"/;
const CARD_TITLE = /<h3[^>]*>([\s\S]*?)<\/h3>/;
const IMG_ALT = /\balt="([^"]*)"/;

/**
 * Vignettes de catalogue : même balisage sur l'accueil, les tops, les nouveautés et la recherche.
 * Déduplique par slug et garde l'ordre de la page.
 */
export function parseToonakiCards(html: string, limit = 60): AnimeCard[] {
  const out: AnimeCard[] = [];
  const seen = new Set<string>();
  const anchor = /<a\b[^>]*href="\/fr\/([a-z0-9-]+-\d+)"[^>]*>([\s\S]*?)<\/a>/g;
  let m: RegExpExecArray | null;
  while ((m = anchor.exec(html))) {
    const [, slug, body] = m;
    if (seen.has(slug)) continue;
    const image = body.match(CARD_IMAGE)?.[1];
    if (!image) continue;
    seen.add(slug);
    const heading = body.match(CARD_TITLE)?.[1];
    const alt = body.match(IMG_ALT)?.[1];
    const title = clean(heading || alt || slug);
    const caption = body.match(
      /<span class="whitespace-nowrap">Ch\.\s*(?:<!--\s*-->)?\s*(\d+)<\/span>/,
    )?.[1];
    out.push({
      slug: toonakiSlug(slug),
      title,
      image,
      banner: image,
      source: "toonaki",
      ...(caption ? { caption: `Chapitre ${caption}` } : {}),
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Fiche d'une œuvre : titre, synopsis, vignette, genres et chapitres publiés. */
export function parseToonakiSeries(html: string, slug: string): ToonakiSeries | null {
  const title = clean(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "");
  if (!title) return null;
  const description = clean(html.match(/Synopsis<\/h2>\s*<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "");
  const author = clean(html.match(/Par(?:\s*<!--\s*-->)*\s*([^<]+)<\/p>/)?.[1] ?? "");
  const image =
    html.match(/<img\b[^>]*src="(https:\/\/cdn\.toonaki\.com\/webtoons\/[^"]+)"/)?.[1] ?? "";
  const totalChapters = Number(html.match(/(\d+)\s+chapitres?\s+en ligne/i)?.[1] ?? 0);
  const genres = [
    ...new Set(
      [...html.matchAll(/href="\/fr\/genre\/([a-z0-9-]+)"/g)].map((m) => {
        const label = clean(m[1]).replace(/-/g, " ");
        return label.charAt(0).toUpperCase() + label.slice(1);
      }),
    ),
  ].slice(0, 8);

  const chapters = new Map<number, ToonakiChapter>();
  const link = new RegExp(`<a\\b[^>]*href="/fr/${escapeRegExp(slug)}/(\\d+)"[^>]*>`, "g");
  let m: RegExpExecArray | null;
  while ((m = link.exec(html))) {
    const number = Number(m[1]);
    if (!Number.isInteger(number) || number < 1) continue;
    const age = m[0].match(/title="([^"]+)"/)?.[1];
    chapters.set(number, {
      number,
      url: `https://toonaki.com/fr/${slug}/${number}`,
      ...(age ? { age: clean(age) } : {}),
    });
  }

  return {
    slug: toonakiSlug(slug),
    source: "toonaki",
    title,
    description,
    author,
    image,
    banner: image,
    genres,
    ...(totalChapters > 0 ? { totalChapters } : {}),
    chapters: [...chapters.values()].sort((a, b) => a.number - b.number),
  };
}

/** Classement ou nouveautés : vignettes + numéro du dernier chapitre quand il est affiché. */
export function parseToonakiUpdates(html: string, limit = 24): AnimeCard[] {
  return parseToonakiCards(html, limit).map((card) => {
    const slug = card.slug.slice("toonaki:".length);
    const last = html.match(new RegExp(`href="/fr/${escapeRegExp(slug)}/(\\d+)"`))?.[1];
    return last ? { ...card, caption: `Chapitre ${last}` } : card;
  });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
