import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        (await import("../cloud.server")).post(request),
    },
  },
});
