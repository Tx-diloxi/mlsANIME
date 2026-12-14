import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-[24px] bg-surface", className)} {...props} />;
}

export { Skeleton };
