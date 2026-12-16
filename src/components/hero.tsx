import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { fetchAnime } from "@/lib/anime/functions";
import type { AnimeCard } from "@/lib/anime/types";
import { useSettingsStore } from "@/lib/settings-store";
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
      className="px-[var(--gutter)] max-md:-mt-[calc(var(--nav-h)+env(safe-area-inset-top))] max-md:px-0"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") setIndex((i) => clamp(i + 1));
        if (event.key === "ArrowLeft") setIndex((i) => clamp(i - 1));
      }}
    >
      <div
        ref={frame}
        className="relative isolate overflow-hidden rounded-[36px] bg-elevated max-md:rounded-none"
      >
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
              className="relative flex min-h-[500px] w-full shrink-0 flex-col justify-end md:min-h-[460px]"
              aria-hidden={i !== index}
              inert={i !== index}
            >
              <img
                src={item.banner}
                alt=""
                referrerPolicy="no-referrer"
                decoding="async"
                loading={i === 0 ? "eager" : "lazy"}
                draggable={false}
                className="absolute inset-0 -z-20 size-full object-cover"
              />
              <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(10,10,13,0.92)_0%,rgba(10,10,13,0.5)_50%,rgba(10,10,13,0)_85%),linear-gradient(to_bottom,rgba(10,10,13,0.4)_0%,rgba(10,10,13,0)_30%,rgba(10,10,13,0.6)_100%)]" />
              <HeroBody item={item} />
            </div>
          ))}
        </div>

        {count > 1 ? <HeroDots items={items} index={index} setIndex={setIndex} /> : null}
      </div>
    </section>
  );
}

/** Pastilles de navigation : un verre liquide posé en bas de l'affiche. */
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
    <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center md:right-6 md:left-auto md:justify-end">
      <div
        className="glass-media pointer-events-auto flex h-9 items-center rounded-full px-2"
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
            className="group flex h-9 min-w-[18px] items-center justify-center"
          >
            <span
              className={cn(
                "block h-1.5 rounded-full transition-[width,background-color] duration-[var(--motion-fast)]",
                i === index ? "w-7 bg-white" : "w-1.5 bg-white/55 group-hover:bg-white/80",
              )}
            />
          </button>
        ))}
      </div>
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
    <div className="flex flex-col items-start gap-3 p-6 max-md:pb-[72px] md:p-10">
      <span className="rounded-lg bg-accent px-2.5 py-1 text-[13px] font-semibold text-accent-fg">
        À la une
      </span>
      <h1 className="max-w-[16ch] text-[40px] leading-[1.02] text-balance text-white md:text-[64px]">
        {item.title}
      </h1>
      {meta ? <p className="text-[14px] text-white/80">{meta}</p> : null}
      {details.data?.description ? (
        <p className="line-clamp-3 max-w-[540px] text-[16px] leading-[1.45] text-white/85">
          {details.data.description}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-3">
        <Link
          to="/anime/$slug"
          params={{ slug: item.slug }}
          search={{ season: "" }}
          className="flex h-[52px] items-center gap-2 rounded-full bg-[#f5f5f7] px-7 text-[16px] font-bold text-[#0a0a0d] transition-transform duration-[var(--motion-quick)] active:scale-[0.97]"
        >
          <Play className="size-[18px] fill-current" />
          Regarder
        </Link>
        <Link
          to="/anime/$slug"
          params={{ slug: item.slug }}
          search={{ season: "" }}
          className="glass-media flex h-[52px] items-center rounded-full px-6 text-[16px] font-semibold text-white transition-transform duration-[var(--motion-quick)] active:scale-[0.97]"
        >
          Voir la fiche
        </Link>
      </div>
    </div>
  );
}
