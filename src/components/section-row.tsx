import { AnimeCard } from "@/components/anime-card";
import { Rail } from "@/components/rail";
import type { HomeSection } from "@/lib/anime/types";

export function SectionRow({ section }: { section: HomeSection }) {
  return (
    <section className="space-y-2">
      <h2 className="px-[var(--gutter)] text-[20px] font-semibold text-balance">{section.title}</h2>
      <Rail label={section.title}>
        {section.items.map((anime) => (
          <div key={`${section.id}-${anime.slug}`} className="snap-start">
            <AnimeCard anime={anime} />
          </div>
        ))}
      </Rail>
    </section>
  );
}
