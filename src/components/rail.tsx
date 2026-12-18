import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const ARROW =
  "surface absolute top-[calc(50%-24px)] z-10 hidden size-11 items-center justify-center rounded-full text-fg shadow-lg transition-[opacity,transform] duration-[var(--motion-fast)] pointer-fine:flex active:scale-[0.92]";

/**
 * Rangée défilante : glisser au doigt, à la souris ou au trackpad, flèches au survol,
 * les cartes s'alignent sur le bord gauche. Les flèches n'existent que s'il reste de la place.
 */
export function Rail({ children, label }: { children: ReactNode; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const start = el.scrollLeft <= 2;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setEdges((e) => (e.start === start && e.end === end ? e : { start, end }));
  }, []);

  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure, children]);

  const page = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: "smooth" });
  };

  return (
    <div className="group/rail relative">
      <div
        ref={track}
        role="region"
        aria-label={label}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") page(1);
          if (event.key === "ArrowLeft") page(-1);
        }}
        onScroll={measure}
        // Souris : glisser pour défiler, comme au doigt. Le toucher reste natif.
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse" || event.button !== 0) return;
          drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
        }}
        onPointerMove={(event) => {
          const d = drag.current;
          if (!d) return;
          const dx = event.clientX - d.x;
          if (!d.moved && Math.abs(dx) < 6) return;
          d.moved = true;
          event.currentTarget.style.scrollSnapType = "none";
          event.currentTarget.scrollLeft = d.left - dx;
        }}
        onPointerUp={(event) => {
          const d = drag.current;
          drag.current = null;
          event.currentTarget.style.scrollSnapType = "";
          if (d?.moved) {
            const block = (e: Event) => e.stopPropagation();
            event.currentTarget.addEventListener("click", block, { capture: true, once: true });
            window.setTimeout(
              () => event.currentTarget?.removeEventListener("click", block, { capture: true }),
              0,
            );
          }
        }}
        onDragStart={(event) => event.preventDefault()}
        className={cn(
          "flex snap-x snap-proximity gap-[var(--rail-gap)] overflow-x-auto scroll-smooth px-[var(--gutter)] pt-2 pb-6 outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          "scroll-pl-[var(--gutter)] focus-visible:[&]:ring-0",
        )}
      >
        {children}
      </div>
      <button
        type="button"
        aria-label="Faire défiler vers la gauche"
        onClick={() => page(-1)}
        className={cn(
          ARROW,
          "left-[calc(var(--gutter)/2-22px)] max-xl:left-2",
          edges.start ? "pointer-events-none opacity-0" : "opacity-0 group-hover/rail:opacity-100",
        )}
      >
        <ChevronLeft className="size-5" />
      </button>
      <button
        type="button"
        aria-label="Faire défiler vers la droite"
        onClick={() => page(1)}
        className={cn(
          ARROW,
          "right-[calc(var(--gutter)/2-22px)] max-xl:right-2",
          edges.end ? "pointer-events-none opacity-0" : "opacity-0 group-hover/rail:opacity-100",
        )}
      >
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}
