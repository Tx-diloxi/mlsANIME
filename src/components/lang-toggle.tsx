import type { Lang } from "@/lib/anime/types";

export function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div className="segmented" role="group" aria-label="Langue">
      {(["sub", "dub"] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={lang === value}
          onClick={() => onChange(value)}
        >
          {value === "sub" ? "VOSTFR" : "VF"}
        </button>
      ))}
    </div>
  );
}
