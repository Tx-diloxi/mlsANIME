import { cn } from "@/lib/utils";
import type { Lang } from "@/lib/anime/types";

export function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div className="inline-flex rounded-[10px] bg-elevated p-0.5" role="group" aria-label="Langue">
      {(["sub", "dub"] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={lang === value}
          onClick={() => onChange(value)}
          className={cn(
            "h-11 rounded-lg px-5 text-[14px] font-semibold transition-colors duration-[var(--motion-quick)]",
            lang === value
              ? "bg-seg-on text-seg-on-fg shadow-[0_1px_3px_rgba(0,0,0,0.25)]"
              : "text-muted hover:text-fg",
          )}
        >
          {value === "sub" ? "VOSTFR" : "VF"}
        </button>
      ))}
    </div>
  );
}
