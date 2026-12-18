import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** « 1 épisode », « 2 épisodes ». */
export function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

/** Vrai quand la touche tapée vise un champ de saisie : les raccourcis clavier doivent l'ignorer. */
export function isTyping(target: EventTarget | null) {
  return (
    target instanceof Element &&
    Boolean(target.closest("input, select, textarea, [contenteditable]"))
  );
}
