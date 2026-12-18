import type { ReadingProgress, WatchProgress } from "./library-store";
import type { AnimeCard, Lang } from "./types";

/** Résultat de la lecture d'une sauvegarde « Mon compte » d'anime-sama (anime-sama_sauvegarde_*.json). */
export interface AnimeSamaImport {
  /** Favoris et watchlist réunis : mlsANIME n'a pas de watchlist séparée. */
  favorites: AnimeCard[];
  history: WatchProgress[];
  /** Chapitres de scans en cours de lecture. */
  reading: ReadingProgress[];
  /** Œuvres ignorées : scans, entrées abîmées ou adresses inconnues. */
  skipped: number;
}

const CATALOGUE = /\/catalogue\/([a-z0-9-]+)(?:\/([a-z0-9_-]+(?:\/[a-z0-9_-]+)*?))?\/?$/i;

/** Les colonnes de la sauvegarde sont des chaînes JSON (ou, par tolérance, des tableaux déjà décodés). */
function column(data: Record<string, unknown>, key: string): unknown[] {
  const raw = data[key];
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

function slugOf(url: string): string | null {
  return CATALOGUE.exec(url.split(/[?#]/)[0])?.[1].toLowerCase() ?? null;
}

function cardAt(col: (key: string) => unknown[], prefix: string, i: number): AnimeCard | null {
  const url = text(col(`${prefix}Url`)[i]);
  const slug = /\/scan/i.test(url) ? null : slugOf(url);
  if (!slug) return null;
  const image = text(col(`${prefix}Img`)[i]);
  return { slug, title: text(col(`${prefix}Nom`)[i]) || slug, image, banner: image };
}

function langOf(value: string, url: string): Lang {
  return /\/vf\d?(\/|$)/i.test(url) || /^vf/i.test(value) ? "dub" : "sub";
}

const SOURCE_LANG = /^(vostfr|vf\d?)$/i;

/** Lit le fichier JSON exporté par anime-sama ; lève une erreur lisible s'il n'a pas le bon format. */
export function parseAnimeSamaBackup(json: string): AnimeSamaImport {
  let root: unknown;
  try {
    root = JSON.parse(json);
  } catch {
    throw new Error("Ce fichier n’est pas un JSON valide");
  }
  const payload = root as { data?: unknown };
  const data = (payload?.data ?? root) as Record<string, unknown>;
  if (
    !data ||
    typeof data !== "object" ||
    !("favoriUrl" in data || "histoUrl" in data || "watchlistUrl" in data)
  ) {
    throw new Error("Ce fichier ne ressemble pas à une sauvegarde d’anime-sama");
  }

  // Chaque colonne n'est décodée qu'une fois.
  const cols = new Map<string, unknown[]>();
  const col = (key: string) => {
    let values = cols.get(key);
    if (!values) cols.set(key, (values = column(data, key)));
    return values;
  };

  let skipped = 0;
  const favorites = new Map<string, AnimeCard>();
  for (const prefix of ["favori", "watchlist"]) {
    col(`${prefix}Url`).forEach((_, i) => {
      const card = cardAt(col, prefix, i);
      if (!card) return void skipped++;
      favorites.set(card.slug, favorites.get(card.slug) ?? card);
    });
  }

  const history: WatchProgress[] = [];
  const reading: ReadingProgress[] = [];
  col("histoUrl").forEach((rawUrl, i) => {
    const url = text(rawUrl);
    const match = CATALOGUE.exec(url.split(/[?#]/)[0]);
    const type = text(col("histoType")[i]);
    if (!match) return void skipped++;
    const slug = match[1].toLowerCase();
    const panel = (match[2] ?? "").split("/");
    if (/scan/i.test(url) || /scan/i.test(type)) {
      // Scans : la saison est le chemin sans la langue, le chapitre vient du numéro mémorisé.
      const scanBase = panel.filter((p) => !SOURCE_LANG.test(p)).join("/") || "scan";
      const chapter = [
        Number.parseInt(text(data[`savedChapNb${url}`]), 10),
        Number.parseInt(text(col("histoNum")[i]), 10),
      ].find((n) => Number.isFinite(n) && n > 0);
      if (!chapter) return void skipped++;
      const stampScan = Number(col("histoT")[i]);
      reading.push({
        slug,
        base: scanBase,
        animeTitle: text(col("histoNom")[i]) || slug,
        image: text(col("histoImg")[i]),
        chapter,
        max: chapter,
        updatedAt:
          Number.isFinite(stampScan) && stampScan > 0
            ? stampScan
            : Date.now() - (1_000_000 - i) * 1000,
      });
      return;
    }
    const lang = text(col("histoLang")[i]).toLowerCase();
    const sourceLang = SOURCE_LANG.test(lang) ? lang : panel[panel.length - 1];
    const base = panel.filter((p) => !SOURCE_LANG.test(p)).join("/");
    if (!base || !SOURCE_LANG.test(sourceLang)) return void skipped++;

    // Épisode en cours : numéro mémorisé par le site pour cette adresse, sinon celui de l'historique.
    const savedNumber = Number.parseInt(text(data[`savedEpNb${url}`]), 10);
    const listedNumber = Number.parseInt(text(col("histoNum")[i]), 10);
    const index = [savedNumber, listedNumber].find((n) => Number.isFinite(n) && n > 0) ?? 1;
    const label = text(col("histoEp")[i]).replace(/^(épisode|episode)\s*/i, "") || String(index);
    const stamp = Number(col("histoT")[i]);

    history.push({
      episodeId: `as:${slug}:${base}/${sourceLang.toLowerCase()}:${index}`,
      slug,
      animeTitle: text(col("histoNom")[i]) || slug,
      image: text(col("histoImg")[i]),
      label,
      lang: langOf(lang, url),
      time: 0,
      duration: 0,
      // L'ordre de la sauvegarde est du plus ancien au plus récent ; on le garde si la date manque.
      updatedAt: Number.isFinite(stamp) && stamp > 0 ? stamp : Date.now() - (1_000_000 - i) * 1000,
    });
  });

  return { favorites: [...favorites.values()], history, reading, skipped };
}
