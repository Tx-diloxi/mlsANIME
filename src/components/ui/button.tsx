import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { useLiquidGlass } from "@/components/liquid-glass";
import { cn } from "@/lib/utils";

const GLASS = { tint: "rgba(255, 255, 255, 0.07)", frost: 0, bevelDepth: 0.03, shadow: false };

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[15px] font-semibold transition-[transform,background-color,color,opacity] duration-[var(--motion-quick)] ease-[var(--ease-out)] disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 active:not-disabled:scale-[0.96] motion-reduce:active:not-disabled:scale-100",
  {
    variants: {
      variant: {
        default: "bg-fg text-bg hover:bg-fg/90",
        // Sur une image : reste clair dans les deux thèmes.
        media: "bg-on-media text-on-media-fg hover:bg-on-media/90",
        accent: "bg-accent text-accent-fg hover:bg-accent-hover",
        ghost: "bg-transparent text-fg hover:bg-fill",
        subtle: "bg-fill text-fg hover:bg-fill-hover",
        // Verre liquide (liquidGL) : `sticky` pour que la lib accepte l'élément, sans qu'il bouge.
        glass: "glass-thin sticky top-0 text-fg",
      },
      size: {
        default: "h-12 px-6",
        sm: "h-11 px-4 text-[14px]",
        lg: "h-[52px] px-7 text-base",
        icon: "size-11",
        "icon-sm": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const own = React.useRef<HTMLButtonElement | null>(null);
    useLiquidGlass(own, GLASS, variant === "glass");
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={(node: HTMLButtonElement | null) => {
          own.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
