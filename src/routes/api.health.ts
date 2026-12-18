import { createFileRoute } from "@tanstack/react-router";

/** JSON de santé : 200 si tout va bien ou dégradé, 503 si la source est indisponible. */
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const { getHealth } = await import("@/lib/anime/health.server");
        const report = await getHealth(true);
        return Response.json(report, {
          status: report?.status === "down" ? 503 : 200,
          headers: { "Cache-Control": "no-store" },
        });
      },
    },
  },
});
