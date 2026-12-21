import { POPULAR } from "./popular";
import { SITE } from "./site";
import type { AnimeCard, PlanningDay, Season } from "./types";

// Parseurs purs (HTML/JS de la source → données) : aucun réseau, donc testables sur fixtures.
// Si la source change de structure, ce sont ces fonctions qui cassent en premier.

const SIBNET_HOST = "https://video.sibnet.ru";

/* ───────────────────────────── helpers texte ───────────────────────────── */

/**
 * Entités HTML courantes décodées comme le fait le navigateur ; ne touche ni aux espaces ni aux balises.
 * `&amp;` reste à part : `innerHTML` le garde tel quel, et l'API des scans attend ce texte-là.
 */
function decodeEntities(value: string, { amp = true } = {}): string {
  const out = value
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)));
  return amp ? out.replace(/&amp;/g, "&") : out;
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

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function titleFromSlug(slug: string): string {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function absolute(value: string, base = SITE): string {
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("//")) return "https:" + value;
  try {
    return new URL(value, base).toString();
  } catch {
    return value;
  }
}

export const thumb = (slug: string) =>
  `https://cdn.jsdelivr.net/gh/Anime-Sama/IMG@img/contenu/thumb/${slug}.webp`;

/* ───────────────────────────── cartes catalogue ───────────────────────────── */

export function parseCards(html: string, keepAll = false): AnimeCard[] {
  const out: AnimeCard[] = [];
  const seen = new Set<string>();
  const cardRe = /<a[^>]*href="([^"*]*catalogue\/[^"*]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = cardRe.exec(html))) {
    const href = m[1];
    const inner = m[2] || "";
    // Le type décrit le support ; on ne garde que anime et film.
    const typeMatch = inner.match(
      /<div[^>]*class=["'][^"']*\btype-row\b[^"']*["'][^>]*>[\s\S]*?<p[^>]*class=["'][^"']*\binfo-value\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/i,
    );
    const types = typeMatch
      ? cleanText(typeMatch[1])
          .split(",")
          .map((x) => x.trim().toLowerCase())
      : [];
    if (!keepAll && types.length && !types.some((x) => x === "anime" || x === "film")) continue;
    if (!keepAll && /\/scans?(?:\/|$)/i.test(href)) continue;

    const slug = (href.split("?")[0].match(/\/catalogue\/([^/?#]+)/i) || [])[1];
    if (!slug || seen.has(slug)) continue;

    const img = inner.match(/src="([^"*]+contenu[^"*]+)"/i) || inner.match(/src="([^"*]+)"/i);
    let banner = img ? img[1].trim() : "";
    if (banner.includes("flag_") || banner.includes("logo_icon")) banner = "";

    const alt =
      inner.match(/<h2[^>]*class="[^"]*\bcard-title\b[^"]*"[^>]*>([\s\S]*?)<\/h2>/i) ||
      inner.match(/alt="([^"*]+)"/i);
    let title = cleanText(alt?.[1]);
    if (!title || /^(vostfr|vf|va|var|vkr|vcn|vqc|vf1|vf2)$/i.test(title))
      title = titleFromSlug(slug);

    const pop = POPULAR.find((p) => p.slug === slug);
    const image = pop ? pop.image : banner || thumb(slug);
    seen.add(slug);
    out.push({
      slug,
      title,
      image: absolute(image),
      banner: absolute(pop ? pop.banner : banner || image),
    });
  }
  return out;
}

/** Vrai si la page du catalogue annonce une page suivante. */
export function hasNextPage(html: string, page: number): boolean {
  return new RegExp(`(?:[?&;]|&amp;)page(?:=|%3D)${page + 1}(?:[&"'\\s#]|&amp;|$)`).test(html);
}

/* ───────────────────────────── fiche + saisons ───────────────────────────── */

interface Panel {
  label: string;
  path: string;
  scan: boolean;
}

function parseSeasonPanels(html: string): Panel[] {
  const panels: Panel[] = [];
  const seen = new Set<string>();
  const source = html.replace(/<!--([\s\S]*?)-->|\/\*[\s\S]*?\*\//g, "");
  const re = /panneau(Anime|Scan)\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source))) {
    const path = m[3].replace(/^\/+|\/+$/g, "");
    if (!path || path === "url" || seen.has(path)) continue;
    seen.add(path);
    panels.push({ label: cleanText(m[2]), path, scan: m[1] === "Scan" });
  }
  return panels;
}

const LANG_SUFFIX = /\/(?:vostfr|vf[12]?)$/;

function seasonsFromPanels(panels: Panel[]): Season[] {
  const usable = panels.filter((p) => LANG_SUFFIX.test(p.path));
  const seasons: Season[] = [];
  for (const p of usable) {
    const base = p.path.replace(LANG_SUFFIX, "");
    const lang = p.path.slice(base.length + 1);
    const known = seasons.find((s) => s.base === base);
    if (known) known.langs.push(lang);
    else seasons.push({ base, label: p.label, langs: [lang], kind: p.scan ? "scan" : "anime" });
  }
  return seasons;
}

interface ParsedAnimePage {
  title: string;
  description: string;
  /** Visuel publié par la page, ou la miniature du CDN. */
  siteImage: string;
  seasons: Season[];
}

/** Titre de la page (premier <h1>), sinon dérivé du slug. */
export function parseTitle(html: string, slug: string): string {
  return cleanText(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]) || titleFromSlug(slug);
}

export function parseAnimePage(html: string, slug: string): ParsedAnimePage {
  const title = parseTitle(html, slug);
  const synopsis =
    html.match(/id="synopsisText"[^>]*>([\s\S]*?)<\/(?:p|div)>/i) ||
    html.match(/class="synopsis-text"[^>]*>([\s\S]*?)<\/(?:p|div)>/i) ||
    html.match(/<div class="synopsis-content"[^>]*>([\s\S]*?)<\/div>/i);
  let description = cleanText(synopsis?.[1]);
  if (!description)
    description = cleanText(html.match(/property="og:description" content="([^"]+)"/i)?.[1]);
  const siteImage =
    (html.match(/https:\/\/cdn\.jsdelivr\.net\/gh\/Anime-Sama\/IMG@img\/contenu\/[^"' \s)]+/i) ||
      [])[0] || thumb(slug);
  return { title, description, siteImage, seasons: seasonsFromPanels(parseSeasonPanels(html)) };
}

/* ───────────────────────────── épisodes ───────────────────────────── */

export type EpsArrays = Record<string, string[]>;

export function parseEpsArrays(js: string): EpsArrays {
  const out: EpsArrays = {};
  const re = /var\s+(eps[0-9]+)\s*=\s*\[([\s\S]*?)\];/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(js))) {
    const urls: string[] = [];
    const urlRe = /['"]([^'"]*)['"]/g;
    let u: RegExpExecArray | null;
    // Depuis le 12/11/2026 la page ne publie plus que des repères « lien:<n°> » (adresse demandée à l'API du site).
    while ((u = urlRe.exec(m[2]))) urls.push(/^(?:https?:\/\/|lien:\d+$)/i.test(u[1]) ? u[1] : "");
    if (urls.length) out[m[1].toLowerCase()] = urls;
  }
  return out;
}

/** Jeton `epsJeton` publié par la page de saison : il autorise les appels à /api/lien.php. */
export function parseJeton(html: string): string | null {
  return html.match(/epsJeton\s*=\s*["']([^"']+)["']/)?.[1] ?? null;
}

/** Réponse de /api/lien.php : `{ "u": "https://…" }`. */
export function parseLienResponse(text: string): string | null {
  try {
    const u = (JSON.parse(text) as { u?: unknown }).u;
    return typeof u === "string" && /^https:\/\//i.test(u) ? u : null;
  } catch {
    return null;
  }
}

export function sourceEpisodeLabels(html: string, count: number): string[] {
  const source = html.replace(/\/\*[\s\S]*?\*\//g, "");
  const labels: string[] = [];
  const calls =
    /creerListe\(\s*(\d+)\s*,\s*(\d+)\s*\)|newSPF?\(\s*['"]([^'"]+)['"]\s*\)|finirListe\(\s*(\d+)\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = calls.exec(source)) && labels.length < count) {
    if (m[1])
      for (let n = Number(m[1]); n <= Number(m[2]) && labels.length < count; n++)
        labels.push(String(n));
    else if (m[3]) labels.push(m[3]);
    else if (m[4]) for (let n = Number(m[4]); labels.length < count; n++) labels.push(String(n));
  }
  return labels;
}

/* ───────────────────────────── scans ───────────────────────────── */

const rawScanTitle = (html: string) =>
  html.match(/id="titreOeuvre"[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "";

export function parseScanName(html: string): string {
  return cleanText(rawScanTitle(html));
}

/**
 * Nom d'œuvre tel que l'API des scans l'attend : le script du site envoie `innerHTML` du titre, espaces
 * compris (« The Extra’s Academy Survival Guide » avec une espace finale). Le couper donne « Oeuvre not found ».
 */
export function parseScanApiName(html: string): string {
  return decodeEntities(rawScanTitle(html), { amp: false });
}

/** Réponse de get_nb_chap_et_img.php : `{ "1": 20, … }` → chapitres triés. */
export function parseScanChapters(text: string): { number: number; pages: number }[] {
  let data: Record<string, number> = {};
  try {
    data = JSON.parse(text) as Record<string, number>;
  } catch {
    return [];
  }
  return Object.entries(data)
    .map(([key, pages]) => ({ number: Number.parseInt(key, 10), pages: Number(pages) }))
    .filter((c) => c.number > 0 && c.pages > 0)
    .sort((a, b) => a.number - b.number);
}

/* ───────────────────────────── lecteurs vidéo ───────────────────────────── */

export function parseSibnetSource(html: string): string | null {
  const m =
    html.match(/player\.src\(\[\{src:\s*"([^"]+\.mp4[^"]*)"/i) ||
    html.match(/"file"\s*:\s*"([^"]+\.mp4[^"]*)"/i);
  return m ? absolute(m[1], SIBNET_HOST) : null;
}

export function parseHlsSource(html: string): string | null {
  const m =
    html.match(/sources:\s*\[\s*\{[^}]*file:\s*["']([^"']+)["']/i) ||
    html.match(/file:\s*["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i);
  return m ? m[1] : null;
}

export function parseSendvidSource(html: string): string | null {
  const m =
    html.match(/<source[^>]+src=["']([^"']+\.mp4[^"']*)["']/i) ||
    html.match(/property=["']og:video(?::url)?["'][^>]*content=["']([^"']+\.mp4[^"']*)["']/i) ||
    html.match(/content=["']([^"']+\.mp4[^"']*)["'][^>]*property=["']og:video/i);
  return m ? absolute(m[1].replace(/&amp;/g, "&"), "https://sendvid.com") : null;
}

/* ───────────────────────────── planning ───────────────────────────── */

export function parsePlanning(html: string): PlanningDay[] {
  const days: PlanningDay[] = [];
  const dayRe =
    /<div id="(\d)" class="selectedRow([^"]*)">([\s\S]*?)(?=<div id="\d" class="selectedRow|$)/g;
  let m: RegExpExecArray | null;
  while ((m = dayRe.exec(html))) {
    const block = m[3];
    const name = cleanText(block.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1]);
    const date = cleanText(block.match(/<p[^>]*>(\d{1,2}\/\d{1,2})<\/p>/i)?.[1]);
    const items: PlanningDay["items"] = [];
    const cardRe =
      /<div class="as-carte as-carte-anime planning-card[^"]*"([^>]*)>([\s\S]*?)<span class="as-carte-temps">([^<]*)<\/span>/g;
    let c: RegExpExecArray | null;
    while ((c = cardRe.exec(block))) {
      const attrs = c[1];
      const slug = attrs.match(/data-url="\/catalogue\/([^/"]+)/)?.[1];
      if (!slug) continue;
      const nom = cleanText(attrs.match(/data-nom="([^"]*)"/)?.[1]);
      const lang = /planning-card[^"]*\bVF\b/.test(c[0]) ? "dub" : "sub";
      const label = cleanText([...c[2].matchAll(/<span>([^<]+)<\/span>/g)].pop()?.[1]).replace(
        /\s+/g,
        " ",
      );
      items.push({
        slug,
        title: nom || titleFromSlug(slug),
        image: thumb(slug),
        time: cleanText(c[3]),
        label,
        lang,
      });
    }
    days.push({ name, date, today: /pl-aujourdhui/.test(m[2]), items });
  }
  return days;
}
