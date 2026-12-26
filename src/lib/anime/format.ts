import { EPISODE_SOURCE_PREFIX, type SourceId } from "./sources";

export function formatTime(seconds?: number): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "—";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

export function hashHue(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) hash = (hash * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(hash) % 360;
}

export interface ParsedEpisodeId {
  /** Identifiant de la source, déduit du préfixe. */
  source: SourceId;
  /** Clé de série utilisée par le stockage local (préfixée pour les sources récentes). */
  slug: string;
  /** Slug brut côté site source (sans préfixe). */
  raw: string;
  base: string;
  lang: string;
  index: number;
}

export function parseEpisodeId(id: string): ParsedEpisodeId | null {
  const m =
    /^([a-z]{2}):([a-z0-9-]+):([a-z0-9_-]+(?:\/[a-z0-9_-]+)*)\/(vostfr|vf[12]?):(\d+)$/i.exec(id);
  if (!m) return null;
  const source = EPISODE_SOURCE_PREFIX[m[1].toLowerCase()];
  if (!source) return null;
  const raw = m[2];
  return {
    source,
    slug: source === "anime-sama" ? raw : `${m[1].toLowerCase()}:${raw}`,
    raw,
    base: m[3],
    lang: m[4],
    index: Number(m[5]),
  };
}
