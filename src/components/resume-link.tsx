import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { resumeTarget, type ResumeItem } from "@/lib/anime/resume";

/** Lien vers le lecteur qui convient à l'élément à reprendre. */
export function ResumeLink({
  item,
  className,
  children,
}: {
  item: ResumeItem;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link {...resumeTarget(item)} className={className}>
      {children}
    </Link>
  );
}
