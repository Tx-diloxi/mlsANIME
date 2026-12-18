import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Pleine (blanche) quand elle est choisie ; les états vu / en cours se posent via className. */
  active?: boolean;
  /** Rend l'enfant (un `Link`, par exemple) avec le style de la puce. */
  asChild?: boolean;
}

const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
  ({ className, active, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : (type ?? "button")}
        className={cn("chip", active && "on", className)}
        {...props}
      />
    );
  },
);
Chip.displayName = "Chip";

export { Chip };
