import { SITE } from "@/lib/anime/site";

const siteHost = new URL(SITE).hostname;

/** Hôtes d'images que le site relaie : le catalogue source et le CDN d'AniList. */
export function isProxiedImageHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === siteHost || h.endsWith(`.${siteHost}`) || h === "anilist.co" || h.endsWith(".anilist.co")
  );
}

/**
 * Passe une image externe par le site : elle devient de même origine, donc le verre liquide
 * (WebGL) peut la lire sans erreur CORS, et le navigateur la garde en cache.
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
