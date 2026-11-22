import type { AiAnalysisState } from "@/lib/domain/types";

/** A run is stuck when no agent has started for this long (one Gemini step can take several minutes). */
export const STALE_MS = 15 * 60 * 1000;
/** Automatic attempts per report before it is marked failed (an admin can still retry). */
export const MAX_ATTEMPTS = 3;

/** What a stuck "running" analysis becomes: back in the queue, or failed after MAX_ATTEMPTS. Null = not stuck. */
export function staleNext(ai: AiAnalysisState, now: number): AiAnalysisState | null {
  if (ai.state !== "running" || now - new Date(ai.heartbeatAt ?? ai.startedAt).getTime() < STALE_MS) return null;
  const attempts = ai.attempts ?? 1;
  const at = new Date(now).toISOString();
  return attempts < MAX_ATTEMPTS
    ? { state: "queued", queuedAt: at, attempts }
    : { state: "failed", at, stage: ai.stage, error: `انقطع التحليل ${attempts} مرات قبل اكتماله — يمكن للمشرف إعادة التحليل`, pipelineId: ai.pipelineId };
}
