import { cn } from "@/lib/utils";

/** Ambiances : chaque tuile ouvre un genre du catalogue d'anime-sama. */
export const MOODS = [
  { genre: "Action", label: "Action", tone: "bg-[#d98a66]" },
  { genre: "Fantasy", label: "Fantasy", tone: "bg-[#ad92cf]" },
  { genre: "Slice of Life", label: "Détente", tone: "bg-[#84b896]" },
  { genre: "Sport", label: "Sport", tone: "bg-[#82b5cc]" },
  { genre: "Romance", label: "Romance", tone: "bg-[#d68e9b]" },
  { genre: "Comédie", label: "Comédie", tone: "bg-[#d6bf72]" },
  { genre: "Isekai", label: "Isekai", tone: "bg-[#8f8ecf]" },
  { genre: "Horreur", label: "Frissons", tone: "bg-[#9b9ba0]" },
] as const;

export function MoodTiles({ active, onPick }: { active: string; onPick: (genre: string) => void }) {
  return (
    <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-4">
      {MOODS.map((m, i) => (
        <button
          key={m.genre}
          style={{ "--i": i } as React.CSSProperties}
          type="button"
          aria-pressed={active === m.genre}
          onClick={() => onPick(active === m.genre ? "" : m.genre)}
          className={cn(
            "flex h-24 items-end rounded-[24px] p-4 text-left text-[17px] font-semibold text-[#0a0a0d]/85 transition-[transform,box-shadow] duration-500 ease-[var(--ease-spring-soft)] active:scale-[0.95] active:duration-100",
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
