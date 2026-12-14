import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { fetchEpisodes } from "@/lib/anime/functions";
import { parseEpisodeId } from "@/lib/anime/format";
import type { WatchProgress } from "@/lib/anime/library-store";

const R = 38;
const C = 2 * Math.PI * R;

export function Ring({ ratio, label }: { ratio: number; label: string }) {
  const value = Math.min(1, Math.max(0, ratio));
  return (
    <svg viewBox="0 0 96 96" className="size-24" role="img" aria-label={label}>
      <circle cx="48" cy="48" r={R} fill="none" strokeWidth="10" className="stroke-fill-hover" />
      <circle
        cx="48"
        cy="48"
        r={R}
        fill="none"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={C}
        strokeDashoffset={C * (1 - value)}
        transform="rotate(-90 48 48)"
        className="stroke-accent transition-[stroke-dashoffset] duration-500"
      />
      <text
        x="48"
        y="54"
        textAnchor="middle"
        className="fill-fg text-[18px] font-semibold tabular-nums"
      >
        {value >= 1 ? "Fini" : `${Math.round(value * 100)} %`}
      </text>
    </svg>
  );
}

/** Anneau d'avancement d'une série : épisode atteint sur le nombre d'épisodes de la saison. */
export function SeriesRing({ entry }: { entry: WatchProgress }) {
  const parsed = parseEpisodeId(entry.episodeId);
  const episodes = useQuery({
    queryKey: ["episodes", parsed?.slug, parsed?.base],
    queryFn: () => fetchEpisodes({ data: { slug: parsed!.slug, base: parsed!.base } }),
    enabled: Boolean(parsed),
  });
  const total = episodes.data?.length ?? 0;
  const ratio = parsed && total ? parsed.index / total : 0;
  return (
    <Link
      to="/watch"
      search={{ id: entry.episodeId, lang: entry.lang }}
      className="flex w-32 shrink-0 flex-col items-center gap-2 rounded-2xl px-2 py-3 text-center transition-colors duration-[var(--motion-quick)] hover:bg-fill-soft"
    >
      <Ring ratio={ratio} label={`${entry.animeTitle}, ${Math.round(ratio * 100)} %`} />
      <span className="line-clamp-2 text-[14px] font-semibold">{entry.animeTitle}</span>
      <span className="text-[12px] text-muted tabular-nums">
        {total ? `E ${parsed?.index} sur ${total}` : `Épisode ${entry.label}`}
      </span>
    </Link>
  );
}
