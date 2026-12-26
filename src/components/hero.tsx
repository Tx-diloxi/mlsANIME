import { posterTitleSize } from "@/lib/title-size";
import { imageUrl } from "@/lib/image-url";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { fetchAnime } from "@/lib/anime/functions";
import type { AnimeCard } from "@/lib/anime/types";
import { useSettingsStore } from "@/lib/settings-store";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SLIDE_MS = 7000;

/** Grande affiche à la une : bannière plein cadre, titre, synopsis et deux actions, avec pastilles de navigation. */
/** Distance avant de considérer le geste comme un glissement horizontal. */
const DRAG_START = 8;
/** Décélération d'un défilement natif : sert à projeter où le geste s'arrêterait. */
const DECELERATION = 0.998;
const project = (velocity: number) => ((velocity / 1000) * DECELERATION) / (1 - DECELERATION);

/**
 * Grande affiche à la une. Les affiches suivent le doigt ou la souris 1:1, puis se posent là où le
 * geste aurait fini (projection de l'élan) ; le geste reste interruptible. Pastilles pour naviguer.
 */
export function Hero({ items }: { items: AnimeCard[] }) {
  const [index, setIndex] = useState(0);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);
  const autoplay = useSettingsStore((s) => s.heroAutoplay);
  const count = items.length;
  const frame = useRef<HTMLDivElement>(null);
  const suppressClick = useRef(false);
  const gesture = useRef<{
    x: number;
    y: number;
    last: { x: number; t: number }[];
    active: boolean;
    id: number;
  } | null>(null);

  useEffect(() => {
    if (!autoplay || hovered || dragging || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % count), SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [index, autoplay, hovered, dragging, count]);

  if (!count) return null;
  const clamp = (i: number) => Math.max(0, Math.min(count - 1, i));

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    gesture.current = {
      x: event.clientX,
      y: event.clientY,
      last: [{ x: event.clientX, t: event.timeStamp }],
      active: false,
      id: event.pointerId,
    };
  };
  const onPointerMove = (event: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    if (!g.active) {
      if (Math.abs(dx) < DRAG_START || Math.abs(dx) < Math.abs(dy)) return;
      g.active = true;
      setDragging(true);
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }
    g.last.push({ x: event.clientX, t: event.timeStamp });
    if (g.last.length > 6) g.last.shift();
    // Résistance progressive au-delà des bouts.
    const beyond = (index === 0 && dx > 0) || (index === count - 1 && dx < 0);
    setOffset(beyond ? dx * 0.35 : dx);
  };
  const finish = (event: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    gesture.current = null;
    if (!g.active) return;
    const first = g.last[0];
    const last = g.last[g.last.length - 1];
    const velocity = ((last.x - first.x) / Math.max(1, last.t - first.t)) * 1000;
    const width = frame.current?.clientWidth || 1;
    // Où le geste s'arrêterait, en nombre d'affiches ; au plus une par geste.
    const landing = (offset + project(velocity)) / width;
    const steps = Math.max(-1, Math.min(1, Math.round(-landing)));
    setIndex((i) => clamp(i + steps));
    setOffset(0);
    setDragging(false);
    suppressClick.current = true;
    window.setTimeout(() => (suppressClick.current = false), 0);
  };

  return (
    <section
      aria-roledescription="carrousel"
      aria-label="À la une"
      data-bleed
      className="max-md:-mt-[calc(var(--nav-h)+env(safe-area-inset-top))]"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") setIndex((i) => clamp(i + 1));
        if (event.key === "ArrowLeft") setIndex((i) => clamp(i - 1));
      }}
    >
      <div ref={frame} className="relative isolate overflow-hidden bg-elevated">
        <div
          className={cn(
            "flex touch-pan-y select-none",
            !dragging &&
              "transition-transform duration-[450ms] ease-[var(--ease-smooth-out)] motion-reduce:duration-0",
          )}
          style={{ transform: `translate3d(calc(${-index * 100}% + ${offset}px), 0, 0)` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finish}
          onPointerCancel={finish}
          onClickCapture={(event) => {
            if (suppressClick.current) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
          onDragStart={(event) => event.preventDefault()}
        >
          {items.map((item, i) => (
            <div
              key={item.slug}
              className="relative flex min-h-[88svh] w-full shrink-0 flex-col justify-end md:min-h-[92svh]"
              aria-hidden={i !== index}
              inert={i !== index}
            >
              <img
                src={imageUrl(item.banner)}
                alt=""
                referrerPolicy="no-referrer"
                decoding="async"
                loading={i === 0 ? "eager" : "lazy"}
                draggable={false}
                className="absolute inset-0 -z-20 size-full object-cover"
              />
              <div className="absolute inset-0 -z-10 poster-scrim" />
              <HeroBody item={item} />
            </div>
          ))}
        </div>

        {count > 1 ? <HeroDots items={items} index={index} setIndex={setIndex} /> : null}
      </div>
    </section>
  );
}

/** Pastilles de navigation : une pastille posée en bas de l'affiche. */
function HeroDots({
  items,
  index,
  setIndex,
}: {
  items: AnimeCard[];
  index: number;
  setIndex: (i: number) => void;
}) {
  return (
    <div
      className="absolute bottom-[calc(var(--dock-h)+8px)] left-[var(--gutter)] flex items-center gap-2 md:bottom-12"
      role="group"
      aria-label="Choisir une affiche"
    >
      {items.map((item, i) => (
        <button
          key={item.slug}
          type="button"
          aria-label={`${item.title}, ${i + 1} sur ${items.length}`}
          aria-current={i === index}
          onClick={() => setIndex(i)}
          className="group flex h-11 items-center"
        >
          <span
            className={cn(
              "block h-[3px] rounded-full transition-[width,background-color] duration-[var(--motion-fast)]",
              i === index ? "w-14 bg-accent" : "w-7 bg-fg/35 group-hover:bg-fg/60",
            )}
          />
        </button>
      ))}
    </div>
  );
}

function HeroBody({ item }: { item: AnimeCard }) {
  const details = useQuery({
    queryKey: ["anime", item.slug],
    queryFn: () => fetchAnime({ data: { slug: item.slug } }),
    staleTime: 10 * 60_000,
  });
  const seasons = details.data?.seasons.filter((s) => s.kind !== "scan").length ?? 0;
  const meta = seasons ? `${seasons} saison${seasons > 1 ? "s" : ""} · VOSTFR et VF` : "";

  return (
    <div className="grid items-end gap-6 px-[var(--gutter)] pt-28 pb-[calc(var(--dock-h)+56px)] md:grid-cols-[minmax(0,1fr)_minmax(300px,400px)] md:gap-16 md:pb-32">
      <div className="min-w-0">
        {item.logo ? (
          <>
            <h1 className="sr-only">{item.title}</h1>
            <img
              src={item.logo}
              alt=""
              referrerPolicy="no-referrer"
              className="max-h-[clamp(60px,9vw,132px)] max-w-full object-contain object-left drop-shadow-[0_6px_28px_rgba(0,0,0,0.75)]"
            />
          </>
        ) : (
          <h1 className={cn("leading-[0.88] text-balance text-white", posterTitleSize(item.title))}>
            {item.title}
          </h1>
        )}
      </div>
      <div className="flex flex-col items-start gap-4 md:pb-3">
        {meta ? <p className="text-[15px] font-medium text-white/80">{meta}</p> : null}
        {details.data?.description ? (
          <p className="line-clamp-4 text-[16px] leading-[1.5] text-white/85">
            {details.data.description}
          </p>
        ) : null}
        <div className="mt-1 flex flex-wrap gap-3">
          <Link
            to="/anime/$slug"
            params={{ slug: item.slug }}
            search={{ season: "" }}
            className={cn(buttonVariants({ variant: "media", size: "lg" }))}
          >
            <Play className="size-[18px] fill-current" />
            Regarder
          </Link>
          <Link
            to="/anime/$slug"
            params={{ slug: item.slug }}
            search={{ season: "" }}
            className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "scrim text-white")}
          >
            Voir la fiche
          </Link>
        </div>
      </div>
    </div>
  );
}
