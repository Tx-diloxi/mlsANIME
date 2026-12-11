import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { fetchAnime } from "@/lib/anime/functions";
import type { AnimeCard } from "@/lib/anime/types";
import { useSettingsStore } from "@/lib/settings-store";
import { cn } from "@/lib/utils";

const CONTROL =
  "flex size-11 items-center justify-center rounded-full bg-fill text-fg transition-[transform,background-color,opacity] duration-[var(--motion-quick)] hover:bg-fill-hover active:scale-[0.92] disabled:opacity-40";

/** Distance minimale avant de considérer le geste comme un glissement horizontal. */
const DRAG_START = 8;
/** Décélération d'un défilement natif : sert à projeter où le geste s'arrêterait. */
const DECELERATION = 0.998;
const project = (velocity: number) => ((velocity / 1000) * DECELERATION) / (1 - DECELERATION);

/**
 * Cartes éditoriales façon Apple Musique : étiquette, titre et sous-titre au-dessus de l'image,
 * deux cartes visibles sur grand écran, la suivante qui dépasse sur mobile.
 * Les cartes suivent le doigt ou la souris 1:1, puis se posent là où le geste aurait fini.
 */
export function Hero({ items }: { items: AnimeCard[] }) {
  const [index, setIndex] = useState(0);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const autoplay = useSettingsStore((s) => s.heroAutoplay);
  const [paused, setPaused] = useState(false);
  const playing = autoplay && !paused;
  const [hovered, setHovered] = useState(false);
  const [metrics, setMetrics] = useState({ step: 0, perView: 1 });
  const track = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    x: number;
    y: number;
    last: { x: number; t: number }[];
    active: boolean;
    id: number;
  } | null>(null);
  const suppressClick = useRef(false);

  const count = items.length;
  const maxIndex = Math.max(0, count - metrics.perView);
  const clampIndex = (i: number) => Math.max(0, Math.min(maxIndex, i));

  // Largeur d'un pas (carte + espace) et nombre de cartes visibles, relus à chaque redimensionnement.
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      const first = el.firstElementChild as HTMLElement | null;
      if (!first) return;
      const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0;
      const step = first.getBoundingClientRect().width + gap;
      const inner = el.clientWidth - 2 * (Number.parseFloat(getComputedStyle(el).paddingLeft) || 0);
      const perView = Math.max(1, Math.floor((inner + gap) / step + 0.01));
      setMetrics((m) => (m.step === step && m.perView === perView ? m : { step, perView }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [count]);

  // Défilement automatique : en pause au survol, pendant un geste, sur demande et si
  // « réduire les animations » est activé. Il boucle jusqu'à la première carte.
  useEffect(() => {
    if (!playing || hovered || dragging || maxIndex === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setIndex((i) => (i >= maxIndex ? 0 : i + 1)), 6000);
    return () => window.clearTimeout(id);
  }, [index, playing, hovered, dragging, maxIndex]);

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
      // Intention : un déplacement net et plutôt horizontal avant de capter le geste.
      if (Math.abs(dx) < DRAG_START || Math.abs(dx) < Math.abs(dy)) return;
      g.active = true;
      setDragging(true);
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }
    g.last.push({ x: event.clientX, t: event.timeStamp });
    if (g.last.length > 6) g.last.shift();
    // Résistance progressive au-delà des bouts.
    const beyond = (index === 0 && dx > 0) || (index === maxIndex && dx < 0);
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
    // Où le geste s'arrêterait, en nombre de cartes, avec au plus deux cartes par geste.
    const landing = (offset + project(velocity)) / (metrics.step || 1);
    const steps = Math.max(-2, Math.min(2, Math.round(-landing)));
    setIndex((i) => clampIndex(i + steps));
    setOffset(0);
    setDragging(false);
    suppressClick.current = true;
    window.setTimeout(() => (suppressClick.current = false), 0);
  };

  if (!count) return null;

  return (
    <section
      aria-roledescription="carrousel"
      aria-label="À la une"
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") setIndex((i) => clampIndex(i + 1));
        if (event.key === "ArrowLeft") setIndex((i) => clampIndex(i - 1));
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <div className="overflow-hidden">
        <div
          ref={track}
          className={cn(
            "flex touch-pan-y gap-[var(--rail-gap)] px-[var(--gutter)] select-none",
            !dragging &&
              "transition-transform duration-[500ms] ease-[var(--ease-smooth-out)] motion-reduce:duration-0",
          )}
          style={{ transform: `translate3d(${-index * metrics.step + offset}px, 0, 0)` }}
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
            <EditorialCard key={item.slug} item={item} index={i} total={count} />
          ))}
        </div>
      </div>

      {maxIndex > 0 ? (
        <div className="mt-4 flex items-center justify-between px-[var(--gutter)]">
          <button
            type="button"
            className={CONTROL}
            aria-label={playing ? "Mettre en pause le défilement" : "Reprendre le défilement"}
            aria-pressed={!playing}
            onClick={() => setPaused((p) => !p)}
          >
            {playing ? (
              <Pause className="size-5 fill-current" />
            ) : (
              <Play className="size-5 fill-current" />
            )}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              className={CONTROL}
              aria-label="Précédent"
              disabled={index === 0}
              onClick={() => setIndex((i) => clampIndex(i - 1))}
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              className={CONTROL}
              aria-label="Suivant"
              disabled={index === maxIndex}
              onClick={() => setIndex((i) => clampIndex(i + 1))}
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function EditorialCard({ item, index, total }: { item: AnimeCard; index: number; total: number }) {
  const details = useQuery({
    queryKey: ["anime", item.slug],
    queryFn: () => fetchAnime({ data: { slug: item.slug } }),
    staleTime: 10 * 60_000,
  });
  const seasons = details.data?.seasons.filter((s) => s.kind !== "scan").length ?? 0;

  return (
    <Link
      to="/anime/$slug"
      params={{ slug: item.slug }}
      search={{ season: "" }}
      draggable={false}
      aria-roledescription="diapositive"
      aria-label={`${item.title}, ${index + 1} sur ${total}`}
      className="poster-card group block w-[calc(100%-var(--gutter))] shrink-0 outline-none md:w-[calc((100%-var(--rail-gap))/2)]"
    >
      <p className="truncate text-[17px] font-semibold">{item.title}</p>
      <p className="min-h-6 truncate text-[17px] text-muted">
        {seasons ? `${seasons} saison${seasons > 1 ? "s" : ""}` : ""}
      </p>
      <div className="poster relative mt-3 aspect-video overflow-hidden rounded-xl bg-elevated">
        <img
          src={item.banner}
          alt=""
          referrerPolicy="no-referrer"
          decoding="async"
          loading={index < 2 ? "eager" : "lazy"}
          draggable={false}
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 to-transparent" />
        <p className="absolute bottom-4 left-4 line-clamp-2 max-w-[70%] text-[14px] leading-snug text-white">
          {details.data?.description ?? ""}
        </p>
        <span className="glass-thin absolute right-4 bottom-4 flex size-11 items-center justify-center rounded-full text-white opacity-0 transition-opacity duration-[var(--motion-fast)] group-hover:opacity-100 group-focus-visible:opacity-100 max-md:hidden">
          <Play className="ml-0.5 size-5 fill-current" />
        </span>
        <span className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-accent ring-inset opacity-0 group-focus-visible:opacity-100" />
      </div>
    </Link>
  );
}
