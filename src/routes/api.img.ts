import { createFileRoute } from "@tanstack/react-router";
import { isProxiedImageHost } from "@/lib/image-url";
import { SITE } from "@/lib/anime/site";

const MAX_BYTES = 8 * 1024 * 1024;

/** Relais d'images de couverture : seulement les hôtes connus, seulement des images. */
export const Route = createFileRoute("/api/img")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        let target: URL;
        try {
          target = new URL(new URL(request.url).searchParams.get("u") ?? "");
        } catch {
          return new Response("Paramètre invalide", { status: 400 });
        }
        if (target.protocol !== "https:" || !isProxiedImageHost(target.hostname)) {
          return new Response("Hôte non autorisé", { status: 400 });
        }
        let upstream: Response;
        try {
          upstream = await fetch(target, {
            headers: { Referer: `${SITE}/`, Accept: "image/*" },
            redirect: "error",
            signal: AbortSignal.timeout(15000),
          });
        } catch {
          return new Response("Image injoignable", { status: 502 });
        }
        const type = upstream.headers.get("content-type") ?? "";
        const size = Number(upstream.headers.get("content-length") ?? 0);
        if (!upstream.ok || !type.startsWith("image/") || size > MAX_BYTES) {
          return new Response("Image indisponible", {
            status: upstream.ok ? 415 : upstream.status,
          });
        }
        return new Response(upstream.body, {
          headers: {
            "content-type": type,
            "cache-control": "public, max-age=86400, stale-while-revalidate=604800",
            "access-control-allow-origin": "*",
          },
        });
      },
    },
  },
});
