import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { ResumeLink } from "@/components/resume-link";
import { fetchEpisodes, fetchScans } from "@/lib/anime/functions";
import type { ResumeItem } from "@/lib/anime/resume";
import { cn } from "@/lib/utils";

/** Nombre d'épisodes ou de chapitres de la saison : mêmes clés que la fiche et le lecteur, le cache est partagé. */
function useSeasonTotal(item: ResumeItem) {
  const isScan = item.kind === "scan";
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
  return (isScan ? scans.data : episodes.data) ?? 0;
}

/** Ligne de suivi : affiche, titre, où tu en es et barre d'avancement dans la saison. */
export function SeriesRow({ item }: { item: ResumeItem }) {
  const total = useSeasonTotal(item);
  const unit = item.kind === "scan" ? "Ch." : "Ép.";
  const ratio = total ? Math.min(1, item.index / total) : 0;
  const upToDate = total > 0 && item.index >= total;
  const lang = item.kind === "episode" ? ` · ${item.meta.split(" · ")[1]}` : "";
  return (
    <ResumeLink
      item={item}
      className={cn(
        "flex items-center gap-4 rounded-[24px] p-3 pr-4 shadow-[var(--shadow-border)] transition-colors duration-[var(--motion-quick)]",
        upToDate ? "bg-accent/10 hover:bg-accent/15" : "bg-fill-soft hover:bg-fill",
      )}
    >
      <span className="relative shrink-0">
        <img
          src={item.image}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          className="h-[72px] w-12 rounded-sm bg-elevated object-cover"
        />
        {upToDate ? (
          <span className="absolute -right-1.5 -bottom-1.5 flex size-6 items-center justify-center rounded-full bg-accent text-accent-fg ring-2 ring-bg">
            <Check className="size-3.5" strokeWidth={3.5} />
          </span>
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{item.title}</span>
        {upToDate ? (
          <span className="mt-0.5 flex items-center gap-1.5 text-[13px] tabular-nums">
            <span className="font-semibold text-accent">À jour</span>
            <span className="truncate text-muted">
              · {unit} {item.index}
              {lang}
            </span>
          </span>
        ) : (
          <>
            <span className="block truncate text-[13px] text-muted tabular-nums">
              {total ? `${unit} ${item.index} sur ${total}` : item.caption}
              {lang}
            </span>
            {total ? (
              <span className="mt-2 block h-[4px] overflow-hidden rounded-full bg-fill-hover">
                <span
                  className="block h-full rounded-full bg-accent"
                  style={{ width: `${ratio * 100}%` }}
                />
              </span>
            ) : null}
          </>
        )}
      </span>
    </ResumeLink>
  );
}
