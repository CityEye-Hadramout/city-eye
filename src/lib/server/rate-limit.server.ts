// Server-only: durable fixed-window rate limits keyed by a hashed client address.
import { getRequestHeader } from "@tanstack/react-start/server";

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function clientAddress(): string {
  const ip =
    getRequestHeader("cf-connecting-ip") ??
    getRequestHeader("x-real-ip") ??
    getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return ip;
}

export class RateLimitError extends Error {
  constructor() {
    super("عدد المحاولات كبير. يرجى المحاولة بعد قليل.");
    this.name = "RateLimitError";
  }
}

/** Throws RateLimitError when the caller exceeded `max` calls of `action` in `windowSeconds`. */
export async function enforceRateLimit(action: string, max: number, windowSeconds: number) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const key = `${action}:${(await sha256(clientAddress())).slice(0, 32)}`;
  const { data, error } = await supabaseAdmin.rpc("check_rate_limit", {
    _key: key,
    _max: max,
    _window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[rate-limit]", error.message);
    return; // fail open on limiter outage rather than blocking citizens
  }
  if (data === false) throw new RateLimitError();
}
