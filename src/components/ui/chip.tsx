import * as React from "react";
import { cn } from "@/lib/utils";

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Pleine (blanche) quand elle est choisie. */
  active?: boolean;
}

/** Puce-bouton. Pour une puce-lien : `className="chip"` sur le `Link`, avec `data-tone` pour l'état. */
const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
  ({ className, active, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-pressed={active}
      className={cn("chip", active && "on", className)}
      {...props}
    />
  ),
);
Chip.displayName = "Chip";

export { Chip };
