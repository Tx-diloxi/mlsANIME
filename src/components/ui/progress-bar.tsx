import { cn } from "@/lib/utils";

/** Barre d'avancement : `ratio` de 0 à 1, la taille et la position viennent de `className`. */
export function ProgressBar({ ratio, className }: { ratio: number; className?: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  return (
    <span
      role="progressbar"
      aria-label="Avancement"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("block overflow-hidden bg-fill-hover", className)}
    >
      <span className="block h-full bg-accent" style={{ width: `${percent}%` }} />
    </span>
  );
}
