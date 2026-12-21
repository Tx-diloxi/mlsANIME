/** Taille d'un titre d'affiche selon sa longueur : un titre long ne doit pas déborder sur l'en-tête. */
export function posterTitleSize(title: string): string {
  const n = title.length;
  if (n > 36) return "text-[clamp(1.9rem,5vw,4.5rem)] max-w-[22ch]";
  if (n > 20) return "text-[clamp(2.5rem,7vw,6.5rem)] max-w-[14ch]";
  return "text-[clamp(3.25rem,9vw,8rem)] max-w-[12ch]";
}
