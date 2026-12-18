/* Service worker minimal : l'app s'ouvre sans réseau avec la dernière page vue et ses fichiers. */
const CACHE = "mlsanime-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Seulement ce qui vient de l'app : jamais le catalogue, les fonctions serveur ni le proxy vidéo.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api") || url.pathname.startsWith("/_serverFn")) return;

  const isAsset = url.pathname.startsWith("/assets/");
  event.respondWith(
    isAsset
      ? caches.match(request).then((hit) => hit || fetchAndStore(request))
      : fetchAndStore(request).catch(() => caches.match(request).then((hit) => hit || caches.match("/"))),
  );
});

function fetchAndStore(request) {
  return fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  });
}

// Un clic sur une notification de sortie ouvre la fiche de la série.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const open = clients.find((c) => "focus" in c);
      if (open) return open.navigate(url).then((c) => c && c.focus());
      return self.clients.openWindow(url);
    }),
  );
});
