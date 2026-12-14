import { cn } from "@/lib/utils";

/** Ambiances : chaque tuile ouvre un genre du catalogue d'anime-sama. */
export const MOODS = [
  { genre: "Action", label: "Action", tone: "bg-[#ff6b3d]" },
  { genre: "Fantasy", label: "Fantasy", tone: "bg-[#bf5af2]" },
  { genre: "Slice of Life", label: "Détente", tone: "bg-[#30d158]" },
  { genre: "Sport", label: "Sport", tone: "bg-[#64d2ff]" },
  { genre: "Romance", label: "Romance", tone: "bg-[#ff375f]" },
  { genre: "Comédie", label: "Comédie", tone: "bg-[#ffd60a]" },
  { genre: "Isekai", label: "Isekai", tone: "bg-[#5e5ce6]" },
  { genre: "Horreur", label: "Frissons", tone: "bg-[#8e8e93]" },
] as const;

export function MoodTiles({
  active,
  onPick,
}: {
  active: string;
  onPick: (genre: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {MOODS.map((m) => (
        <button
          key={m.genre}
          type="button"
          aria-pressed={active === m.genre}
          onClick={() => onPick(active === m.genre ? "" : m.genre)}
          className={cn(
            "flex h-24 items-end rounded-2xl p-4 text-left text-[17px] font-semibold text-black/80 transition-[transform,box-shadow] duration-[var(--motion-quick)] active:scale-[0.97]",
            m.tone,
            active === m.genre && "ring-2 ring-fg ring-offset-2 ring-offset-bg",
          )}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
