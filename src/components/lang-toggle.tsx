import { cn } from "@/lib/utils";
import type { Lang } from "@/lib/anime/types";

export function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div
      className="inline-flex rounded-full bg-fill-soft p-1 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
      role="group"
      aria-label="Langue"
    >
      {(["sub", "dub"] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={lang === value}
          onClick={() => onChange(value)}
          className={cn(
            "h-10 rounded-full px-5 text-[14px] font-semibold transition-colors duration-[var(--motion-quick)]",
            lang === value ? "bg-seg-on text-seg-on-fg" : "text-muted hover:text-fg",
          )}
        >
          {value === "sub" ? "VOSTFR" : "VF"}
        </button>
      ))}
    </div>
  );
}
