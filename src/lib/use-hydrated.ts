import { useEffect, useState } from "react";

/** Faux au rendu serveur et au premier rendu client : évite de diverger du HTML pour tout ce qui vient de localStorage. */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
