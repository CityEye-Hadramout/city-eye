import { createFileRoute } from "@tanstack/react-router";

/** Constant-time comparison so the secret can't be guessed from response timing. */
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Scheduled background processor (called by the GitHub Actions schedule in .github/workflows).
 * Recovers stuck runs and analyses a small, bounded batch of waiting reports. Needs AI_QUEUE_SECRET.
 */
export const Route = createFileRoute("/api/public/process-ai-queue")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["AI_QUEUE_SECRET"];
        if (!secret) return Response.json({ error: "not configured" }, { status: 503 });
        const auth = request.headers.get("authorization") ?? "";
        if (!safeEqual(auth, `Bearer ${secret}`)) return Response.json({ error: "unauthorized" }, { status: 401 });
        const { processQueued } = await import("@/services/ai/runner.server");
        const result = await processQueued(3, "schedule");
        return Response.json(result, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});
