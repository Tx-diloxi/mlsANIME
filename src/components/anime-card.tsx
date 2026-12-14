import { Link } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { CoverImage } from "@/components/cover-image";
import { ResumeLink } from "@/components/resume-link";
import type { ResumeItem } from "@/lib/anime/resume";
import type { AnimeCard as AnimeCardData } from "@/lib/anime/types";
import { cn } from "@/lib/utils";

const CARD = "poster-card group flex flex-col gap-3 rounded-[22px] outline-none";

export function AnimeCard({
  anime,
  fluid = false,
  landscape = false,
  caption,
  progress,
  resume,
}: {
  anime: AnimeCardData;
  /** Remplit la cellule d'une grille au lieu d'une largeur fixe (rangées horizontales). */
  fluid?: boolean;
  /** Vignette 16:9 façon Apple TV ; sans bannière, l'affiche est posée sur un fond flouté. */
  landscape?: boolean;
  caption?: string;
  /** Avancement 0..1 affiché en barre sous l'affiche. */
  progress?: number;
  /** Si présent, la carte relance cet épisode ou ce chapitre au lieu d'ouvrir la fiche. */
  resume?: ResumeItem;
}) {
  const size = cn(
    CARD,
    fluid
      ? "w-full"
      : landscape
        ? "w-[clamp(240px,22vw,460px)] shrink-0"
        : "w-[clamp(140px,11vw,240px)] shrink-0",
  );
  const ratio = progress ?? resume?.ratio;
  const text = caption ?? resume?.caption;
  const hasBanner = Boolean(anime.banner) && anime.banner !== anime.image;
  const body = (
    <>
      <div className="poster relative rounded-[22px]">
        {landscape ? (
          <div className="relative aspect-video w-full overflow-hidden rounded-[22px] bg-elevated">
            {hasBanner ? (
              <CoverImage
                src={anime.banner}
                alt=""
                seed={anime.slug}
                className="absolute inset-0 rounded-[22px]"
              />
            ) : (
              <>
                <CoverImage
                  src={anime.image}
                  alt=""
                  seed={anime.slug}
                  className="absolute inset-y-0 left-1/2 aspect-[2/3] h-full -translate-x-1/2 rounded-none shadow-[0_0_24px_rgba(0,0,0,0.5)]"
                />
              </>
            )}
            <span className="pointer-events-none absolute inset-0 rounded-[22px] outline outline-[0.5px] -outline-offset-[0.5px] outline-border" />
          </div>
        ) : (
          <CoverImage
            src={anime.image}
            alt=""
            seed={anime.slug}
            className="aspect-[2/3] w-full rounded-[22px]"
          />
        )}
        <span className="glass-media absolute right-3 bottom-3 flex size-10 items-center justify-center rounded-full text-white opacity-0 transition-opacity duration-[var(--motion-fast)] group-hover:opacity-100 group-focus-visible:opacity-100 max-md:hidden">
          <Play className="ml-0.5 size-5 fill-current" />
        </span>
        {ratio ? (
          <span className="absolute inset-x-4 bottom-3.5 h-[5px] overflow-hidden rounded-full bg-white/30 group-hover:hidden">
            <span
              className="block h-full rounded-full bg-accent"
              style={{ width: `${Math.min(100, Math.max(0, (ratio ?? 0) * 100))}%` }}
            />
          </span>
        ) : null}
        <span className="pointer-events-none absolute inset-0 rounded-[22px] opacity-0 ring-2 ring-accent transition-opacity group-focus-visible:opacity-100" />
      </div>
      <div className="min-w-0 px-0.5">
        <p className="line-clamp-2 text-[15px] leading-[1.3] font-semibold">{anime.title}</p>
        {text ? <p className="mt-0.5 truncate text-[13px] text-muted">{text}</p> : null}
      </div>
    </>
  );

  return resume ? (
    <ResumeLink item={resume} className={size}>
      {body}
    </ResumeLink>
  ) : (
    <Link to="/anime/$slug" params={{ slug: anime.slug }} search={{ season: "" }} className={size}>
      {body}
    </Link>
  );
}
