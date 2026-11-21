/** Delays (ms) between attempts on the primary model when Gemini reports a temporary problem. */
export const RETRY_DELAYS_MS = [2000, 5000] as const;

/**
 * Temporary provider problems (high demand, overload, rate limit, 5xx) are worth retrying.
 * Bad requests, invalid keys and permission errors are not.
 */
export function isTransientAiError(status: number | null, message: string): boolean {
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) return true;
  if (status !== null) return false;
  return /high demand|overloaded|unavailable|try again later|rate limit|resource.?exhausted|timeout|timed out|ECONNRESET|fetch failed/i.test(message);
}
