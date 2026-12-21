import type { ReactNode } from "react";
import { AnimeCard } from "@/components/anime-card";
import { Rail } from "@/components/rail";
import type { HomeSection } from "@/lib/anime/types";

/** Rangée éditoriale : le titre tient une colonne à gauche, les affiches défilent à droite. */
export function EditorialRow({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section className="md:grid md:grid-cols-[minmax(180px,16vw)_minmax(0,1fr)] md:items-start md:gap-6 md:pl-[var(--gutter)]">
      <div className="px-[var(--gutter)] max-md:pb-1 md:sticky md:top-24 md:px-0 md:pt-2">
        <h2 className="section-title">{title}</h2>
        <p className="mt-2 text-[14px] text-muted tabular-nums">
          {count} anime{count > 1 ? "s" : ""}
        </p>
      </div>
      <div className="min-w-0 md:[&_[role=region]]:scroll-pl-0 md:[&_[role=region]]:pl-0">
        <Rail label={title}>{children}</Rail>
      </div>
    </section>
  );
}

export function SectionRow({ section }: { section: HomeSection }) {
  return (
    <EditorialRow title={section.title} count={section.items.length}>
      {section.items.map((anime) => (
        <div key={`${section.id}-${anime.slug}`} className="snap-start">
          <AnimeCard anime={anime} />
        </div>
      ))}
    </EditorialRow>
  );
}
