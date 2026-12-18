import { Chip } from "@/components/ui/chip";
import { STATUS_LABELS, useLibraryStore, type SeriesStatus } from "@/lib/anime/library-store";

const ORDER: SeriesStatus[] = ["planned", "watching", "done", "dropped"];

/** Statut d'une série du suivi : un toucher le choisit, un second le retire. */
export function StatusPicker({ slug }: { slug: string }) {
  const status = useLibraryStore((s) => s.statuses[slug]);
  const setStatus = useLibraryStore((s) => s.setStatus);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Statut">
      {ORDER.map((value) => (
        <Chip
          key={value}
          aria-pressed={status === value}
          active={status === value}
          onClick={() => setStatus(slug, status === value ? undefined : value)}
        >
          {STATUS_LABELS[value]}
        </Chip>
      ))}
    </div>
  );
}
