import { useQuery } from "@tanstack/react-query";
import { ResumeLink } from "@/components/resume-link";
import { fetchEpisodes, fetchScans } from "@/lib/anime/functions";
import type { ResumeItem } from "@/lib/anime/resume";

const R = 38;
const C = 2 * Math.PI * R;

function Ring({ ratio, label }: { ratio: number; label: string }) {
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

/** Anneau d'avancement d'une série : numéro atteint sur le nombre d'épisodes ou de chapitres de la saison. */
export function SeriesRing({ item }: { item: ResumeItem }) {
  const isScan = item.kind === "scan";
  // Mêmes clés que la fiche et le lecteur : le cache est partagé, seul le nombre est gardé ici.
  const episodes = useQuery({
    queryKey: ["episodes", item.slug, item.base],
    queryFn: () => fetchEpisodes({ data: { slug: item.slug, base: item.base } }),
    select: (list) => list.length,
    enabled: !isScan && Boolean(item.base),
    staleTime: 10 * 60_000,
  });
  const scans = useQuery({
    queryKey: ["scans", item.slug, item.base],
    queryFn: () => fetchScans({ data: { slug: item.slug, base: item.base } }),
    select: (book) => book.chapters.length,
    enabled: isScan,
    staleTime: 10 * 60_000,
  });
  const total = (isScan ? scans.data : episodes.data) ?? 0;
  const ratio = total ? item.index / total : 0;
  const unit = isScan ? "Ch." : "E";
  return (
    <ResumeLink
      item={item}
      className="flex w-32 shrink-0 flex-col items-center gap-2 rounded-2xl px-2 py-3 text-center transition-colors duration-[var(--motion-quick)] hover:bg-fill-soft"
    >
      <Ring ratio={ratio} label={`${item.title}, ${Math.round(ratio * 100)} %`} />
      <span className="line-clamp-2 text-[14px] font-semibold">{item.title}</span>
      <span className="text-[12px] text-muted tabular-nums">
        {total ? `${unit} ${item.index} sur ${total}` : item.caption}
      </span>
    </ResumeLink>
  );
}
