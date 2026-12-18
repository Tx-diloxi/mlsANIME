import { useEffect, useRef, useState, type ReactNode } from "react";
import { Minus } from "lucide-react";
import { cn } from "@/lib/utils";

const OPEN = -96;
const FULL = -240;

/**
 * Ligne de liste façon iOS : un glissement vers la gauche révèle « Retirer », un grand glissement retire d'un coup.
 * En mode modification, un bouton rouge à gauche ouvre la même action, et le contenu ne se lance plus.
 */
export function SwipeRow({
  children,
  onRemove,
  label = "Retirer",
  editing = false,
  className,
}: {
  children: ReactNode;
  onRemove: () => void;
  label?: string;
  editing?: boolean;
  className?: string;
}) {
  const [x, setXState] = useState(0);
  const live = useRef(0);
  const setX = (value: number) => {
    live.current = value;
    setXState(value);
  };
  const [dragging, setDragging] = useState(false);
  const gesture = useRef<{ x: number; y: number; base: number; horizontal: boolean | null } | null>(
    null,
  );
  const swallow = useRef(false);

  // Sortir du mode modification referme la ligne.
  useEffect(() => {
    if (!editing) setX(0);
  }, [editing]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    gesture.current = { x: event.clientX, y: event.clientY, base: x, horizontal: null };
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g) return;
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    if (g.horizontal === null) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      g.horizontal = Math.abs(dx) > Math.abs(dy);
      if (g.horizontal) {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Pas de capture possible : le glissement continue tant que le pointeur reste sur la ligne.
        }
        setDragging(true);
      }
    }
    if (!g.horizontal) return;
    // Résistance au-delà de la position pleine, et pas de glissement vers la droite.
    const raw = g.base + dx;
    setX(raw > 0 ? 0 : raw < FULL ? FULL + (raw - FULL) * 0.3 : raw);
  };
  const end = () => {
    const g = gesture.current;
    gesture.current = null;
    if (!g?.horizontal) return;
    swallow.current = true;
    window.setTimeout(() => (swallow.current = false), 0);
    setDragging(false);
    const at = live.current;
    if (at <= FULL + 8) onRemove();
    else setX(at < OPEN / 2 ? OPEN : 0);
  };

  const open = x !== 0;
  return (
    <div className={cn("relative overflow-hidden rounded-card", className)}>
      <button
        type="button"
        onClick={onRemove}
        tabIndex={open ? 0 : -1}
        aria-hidden={!open}
        className="absolute inset-y-0 right-0 flex w-[84px] items-center justify-center rounded-card bg-danger text-[15px] font-semibold text-white active:brightness-90"
      >
        {label}
      </button>
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        onClickCapture={(event) => {
          if (swallow.current || editing || open) {
            event.preventDefault();
            event.stopPropagation();
            if (!swallow.current && !editing) setX(0);
          }
        }}
        style={{
          transform: `translateX(${x}px)`,
          paddingLeft: editing ? 44 : 0,
          transition: dragging
            ? "none"
            : "transform var(--motion-fast) var(--ease-smooth-out), padding var(--motion-fast) var(--ease-smooth-out)",
        }}
        className="relative touch-pan-y bg-bg"
      >
        {children}
      </div>
      {editing ? (
        <button
          type="button"
          aria-label={open ? "Annuler" : `${label}`}
          onClick={() => setX(open ? 0 : OPEN)}
          className="absolute top-1/2 left-3 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-danger text-white active:scale-90"
        >
          <Minus className="size-4" strokeWidth={3} />
        </button>
      ) : null}
    </div>
  );
}
