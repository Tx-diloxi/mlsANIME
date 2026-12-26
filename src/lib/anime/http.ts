export const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36";

/** Cache mémoire partagé par toutes les sources ; vidé avant les contrôles de santé. */
const cache = new Map<string, { at: number; value: unknown }>();

export function clearSourceCache() {
  cache.clear();
}

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** Lecture d'une page HTML/JSON d'une source, avec les en-têtes d'un navigateur. */
export async function getSourceText(
  url: string,
  referer: string,
  timeoutMs = 12000,
  method: "GET" | "POST" = "GET",
): Promise<{ status: number; text: string }> {
  try {
    const res = await fetch(url, {
      method,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/json,*/*",
        "Accept-Language": "fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7",
        Referer: referer,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { status: res.status, text: res.status < 400 ? await res.text() : "" };
  } catch {
    return { status: 0, text: "" };
  }
}
