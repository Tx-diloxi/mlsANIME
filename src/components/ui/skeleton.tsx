import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl bg-surface", className)} {...props} />;
}

export { Skeleton };
