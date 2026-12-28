import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/** Logo officiel du titre (typographie de l'affiche), comme dans Lume/mlsTV et mlsMOVIES. */
const CACHE_DIR = path.join(process.cwd(), ".cache", "mlsanime-logos");
let diskReady: Promise<void> | null = null;
const cachedMemory = new Map<string, { expires: number; value: unknown }>();

function fileFor(key: string) {
  return path.join(CACHE_DIR, `${createHash("sha256").update(key).digest("hex").slice(0, 32)}.json`);
}

async function cached<T>(
  key: string,
  ttlMs: (value: T) => number,
  load: () => Promise<T>,
): Promise<T> {
  const memory = cachedMemory as Map<string, { expires: number; value: unknown }>;
  const now = Date.now();
  const hit = memory.get(key);
  if (hit && hit.expires > now) return hit.value as T;
  try {
    const entry = JSON.parse(await readFile(fileFor(key), "utf8")) as { expires: number; value: T };
    if (entry.expires > now) {
      memory.set(key, entry);
      return entry.value;
    }
  } catch {
    /* pas de cache disque */
  }
  const value = await load();
  const entry = { expires: Date.now() + ttlMs(value), value };
  memory.set(key, entry);
  diskReady ??= mkdir(CACHE_DIR, { recursive: true }).then(() => undefined).catch(() => undefined);
  await diskReady;
  writeFile(fileFor(key), JSON.stringify(entry)).catch(() => undefined);
  return value;
}
export interface Logo {
  url: string;
  width: number;
  height: number;
  lang: string;
}

const HTML_LOGO_RE =
  /data-image-kind="title_logo"\s+data-image-url="(https:\/\/image\.tmdb\.org\/t\/p\/original\/[^"]+)"\s+data-image-width="(\d+)"\s+data-image-height="(\d+)"[^>]*data-language="([^"]+)"/g;
const MD_LOGO_RE = /https:\/\/image\.tmdb\.org\/t\/p\/original\/([A-Za-z0-9_-]+\.(?:png|svg|jpg|webp))/g;
const SIZE_RE = /\[(\d+)x(\d+)\]\(https:\/\/image\.tmdb\.org\/t\/p\/original\//g;

export function parseLogos(text: string, lang = ""): Logo[] {
  const out = new Map<string, Logo>();
  for (const m of text.matchAll(HTML_LOGO_RE)) {
    out.set(m[1], { url: m[1], width: Number(m[2]), height: Number(m[3]), lang: m[4] });
  }
  const sizes = [...text.matchAll(SIZE_RE)].map((m) => ({ width: Number(m[1]), height: Number(m[2]) }));
  for (const m of text.matchAll(MD_LOGO_RE)) {
    const url = `https://image.tmdb.org/t/p/original/${m[1]}`;
    if (out.has(url)) continue;
    const size = sizes.shift();
    out.set(url, { url, width: size?.width ?? 0, height: size?.height ?? 0, lang });
  }
  return [...out.values()];
}

function score(logo: Logo): number {
  const ratio = logo.width / Math.max(1, logo.height);
  let s = 0;
  if (logo.lang === "fr-FR" || logo.lang === "fr") s += 100;
  else if (logo.lang === "en-US" || logo.lang === "en") s += 50;
  if (logo.width && ratio >= 2 && ratio <= 12) s += 30;
  if (logo.width >= 600) s += 20;
  if (logo.width >= 1200) s += 10;
  if (logo.height >= 80) s += 10;
  if (logo.url.endsWith(".svg")) s -= 30;
  return s;
}

/** Espace les requêtes vers le relais public pour ne pas déclencher de limite de débit. */
let queue = Promise.resolve();
let nextAt = 0;
function paced<T>(work: () => Promise<T>): Promise<T> {
  const task = queue.then(async () => {
    const wait = nextAt - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    nextAt = Date.now() + 600;
    return work();
  });
  queue = task.then(
    () => undefined,
    () => undefined,
  );
  return task;
}

async function readJina(url: string): Promise<string> {
  return paced(async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`https://r.jina.ai/${url}`, {
          headers: { Accept: "text/plain" },
          signal: AbortSignal.timeout(20000),
        });
        if (res.ok) return await res.text();
      } catch {
        /* nouvelle tentative */
      }
      if (attempt === 0) await new Promise((r) => setTimeout(r, 800));
    }
    return "";
  });
}

/** Trouve l'identifiant TMDB d'un anime par son titre (série d'abord, film en repli). */
export function parseTmdbSearch(text: string): { id: number; type: "tv" | "movie" } | null {
  const m = /https:\/\/www\.themoviedb\.org\/(tv|movie)\/(\d+)/.exec(text);
  return m ? { id: Number(m[2]), type: m[1] as "tv" | "movie" } : null;
}

async function findTmdb(title: string): Promise<{ id: number; type: "tv" | "movie" } | null> {
  const q = encodeURIComponent(title.trim().slice(0, 80));
  for (const type of ["tv", "movie"] as const) {
    const text = await readJina(`https://www.themoviedb.org/search/${type}?query=${q}`);
    const m = /https:\/\/www\.themoviedb\.org\/(?:tv|movie)\/(\d+)/.exec(text);
    if (m) return { id: Number(m[1]), type };
  }
  return null;
}

/** Essaie le titre original/anglais d'AniList quand le titre localisé ne matche pas sur TMDB. */
async function findTmdbWithAliases(title: string): Promise<{ id: number; type: "tv" | "movie" } | null> {
  const direct = await findTmdb(title);
  if (direct) return direct;
  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        query: "query($q:String){Media(search:$q,type:ANIME){title{english romaji}}}",
        variables: { q: title },
      }),
      signal: AbortSignal.timeout(5000),
    });
    const names = (await res.json())?.data?.Media?.title ?? {};
    for (const alias of [names.english, names.romaji]) {
      if (!alias || alias.toLowerCase() === title.toLowerCase()) continue;
      const found = await findTmdb(alias);
      if (found) return found;
    }
  } catch {
    /* AniList indisponible : on s'arrête là */
  }
  return null;
}

/** Logo de l'affiche d'un anime, ou null si TMDB n'en publie pas. */
export async function getAnimeTitleLogo(title: string): Promise<string | null> {
  const clean = title.trim();
  if (clean.length < 2) return null;
  return cached(
    `logo:${clean.toLowerCase()}`,
    (result: string | null) => (result ? 24 * 60 * 60_000 : 3 * 60_000),
    async () => {
      const tmdb = await findTmdbWithAliases(clean);
      if (!tmdb) return null;
      let list: Logo[] = [];
      for (const lang of ["fr-FR", "en-US"]) {
        const text = await readJina(
          `https://www.themoviedb.org/${tmdb.type}/${tmdb.id}/images/logos?language=${lang}`,
        );
        list = parseLogos(text, lang);
        if (list.length) break;
      }
      if (!list.length) return null;
      list.sort((a, b) => score(b) - score(a));
      const best = list[0];
      return best.url.endsWith(".svg")
        ? best.url
        : best.url.replace("/t/p/original/", "/t/p/w780/");
    },
  );
}
