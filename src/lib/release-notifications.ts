import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPlanning } from "@/lib/anime/functions";
import { useLibraryStore } from "@/lib/anime/library-store";
import { followedSlugs } from "@/lib/anime/progress";
import { langLabel } from "@/lib/anime/lang";
import { useSettingsStore } from "@/lib/settings-store";

const KEY = "mlsanime.notified.v1";

export const notificationsSupported = () => typeof Notification !== "undefined";

/** Demande l'autorisation au navigateur ; vrai si les notifications sont permises. */
export async function enableNotifications(): Promise<boolean> {
  if (!notificationsSupported()) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}

/** « 18h30 » → minutes depuis minuit, ou null (« ? »). */
export function parseReleaseTime(time: string): number | null {
  const m = time.match(/^(\d{1,2})h(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

const readNotified = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
};

async function show(title: string, body: string, url: string) {
  const options = { body, icon: "/icon-192.png", tag: url, data: { url } };
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration) await registration.showNotification(title, options);
  else new Notification(title, options);
}

/**
 * Notifie quand un épisode d'une série suivie sort aujourd'hui (l'heure est passée).
 * Sans serveur de notification, cela ne fonctionne que pendant que l'app est ouverte.
 */
export function useReleaseNotifications() {
  const enabled = useSettingsStore((s) => s.notifyReleases);
  const planning = useQuery({
    queryKey: ["planning"],
    queryFn: () => fetchPlanning(),
    staleTime: 10 * 60_000,
    enabled,
  });

  useEffect(() => {
    if (!enabled || !planning.data || !notificationsSupported()) return;
    const check = () => {
      if (Notification.permission !== "granted") return;
      const { favorites, progress, reading } = useLibraryStore.getState();
      const followed = followedSlugs(favorites, progress, reading);
      const now = new Date();
      const minutes = now.getHours() * 60 + now.getMinutes();
      const stamp = now.toISOString().slice(0, 10);
      const notified = new Set(readNotified());
      const fresh: string[] = [];
      for (const item of planning.data.find((d) => d.today)?.items ?? []) {
        const at = parseReleaseTime(item.time);
        const id = `${stamp}|${item.slug}|${item.label}|${item.lang}`;
        if (at == null || at > minutes || !followed.has(item.slug) || notified.has(id)) continue;
        fresh.push(id);
        void show(
          item.title,
          `${item.label} · ${langLabel(item.lang)} est disponible`,
          `/anime/${item.slug}?season=`,
        );
      }
      if (fresh.length) {
        // On ne garde que les notifications des derniers jours.
        const keep = [...notified, ...fresh].slice(-200);
        localStorage.setItem(KEY, JSON.stringify(keep));
      }
    };
    check();
    // Onglet caché : inutile de lire le calendrier ; on revérifie dès qu'il revient.
    const timer = window.setInterval(() => !document.hidden && check(), 60_000);
    const onVisible = () => !document.hidden && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, planning.data]);
}
