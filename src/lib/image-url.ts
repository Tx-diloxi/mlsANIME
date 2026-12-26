import { SITE } from "@/lib/anime/site";
import { SOURCES } from "@/lib/anime/sources";

/** Hôtes d'images que le site relaie : toutes les sources et le CDN d'AniList. */
const PROXIED_HOSTS = [
  new URL(SITE).hostname,
  "cdn.anilist.co",
  new URL(SOURCES.sushiscan.url).hostname,
  "c.sushiscan.net",
  new URL(SOURCES["manga-scantrad"].url).hostname,
  "stockage.manga-scantrad.com",
  new URL(SOURCES.poseidon.url).hostname,
  new URL(SOURCES.animoflix.url).hostname,
  "s2.animoflix.com",
];

/** Referer exigé par l'hébergeur de l'image ; les CDNs Sushiscan et AnimoFlix le vérifient. */
const REFERERS: Record<string, string> = {
  "c.sushiscan.net": `${SOURCES.sushiscan.url}/`,
  "s2.animoflix.com": `${SOURCES.animoflix.url}/`,
};

export function isProxiedImageHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return PROXIED_HOSTS.some((host) => h === host || h.endsWith(`.${host}`));
}

export function imageReferer(src: string): string {
  try {
    const host = new URL(src).hostname.toLowerCase();
    if (REFERERS[host]) return REFERERS[host];
    if (host === "anilist.co" || host.endsWith(".anilist.co")) return `${SITE}/`;
    for (const source of Object.values(SOURCES)) {
      const sourceHost = new URL(source.url).hostname;
      if (host === sourceHost || host.endsWith(`.${sourceHost}`)) return `${source.url}/`;
    }
  } catch {
    // URL invalide : on retombe sur le referer historique.
  }
  return `${SITE}/`;
}

/**
 * Passe une image externe par le site : elle devient de même origine,
 * et le navigateur la garde en cache.
 */
export function imageUrl(src: string): string {
  if (!src) return src;
  try {
    const url = new URL(src);
    return url.protocol === "https:" && isProxiedImageHost(url.hostname)
      ? `/api/img?u=${encodeURIComponent(src)}`
      : src;
  } catch {
    return src;
  }
}
