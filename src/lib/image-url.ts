import { SITE } from "@/lib/anime/site";
import { SOURCES } from "@/lib/anime/sources";

const siteHost = new URL(SITE).hostname;

/** Hôtes d'images que le site relaie : les deux sources et le CDN d'AniList. */
export function isProxiedImageHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === siteHost ||
    h.endsWith(`.${siteHost}`) ||
    h === "cdn.toonaki.com" ||
    h === "anilist.co" ||
    h.endsWith(".anilist.co")
  );
}

/** En-tête Referer attendu par l'hébergeur de l'image. */
export function imageReferer(src: string): string {
  try {
    return new URL(src).hostname === "cdn.toonaki.com" ? `${SOURCES.toonaki.url}/` : `${SITE}/`;
  } catch {
    return `${SITE}/`;
  }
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
