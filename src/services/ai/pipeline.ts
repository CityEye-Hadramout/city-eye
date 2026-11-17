import type { AiAnalysisState } from "@/lib/domain/types";
import type { AgentContext, AgentProvider } from "./types";

/**
 * Orchestrates Vision → Verification → Decision; Monitoring runs on a schedule afterwards.
 * Returns `not_configured` without producing any result when no provider is connected —
 * the app never fabricates analysis.
 */
export async function runAgentPipeline(provider: AgentProvider, ctx: AgentContext): Promise<AiAnalysisState> {
  if (!provider.configured || !provider.vision || !provider.verification || !provider.decision) {
    return { state: "not_configured" };
  }
  try {
    const vision = await provider.vision.analyze(ctx);
    const verification = await provider.verification.verify(ctx, vision);
    const decision = await provider.decision.plan(ctx, vision, verification);
    return {
      state: "completed",
      provider: provider.name,
      at: new Date().toISOString(),
      detectedCategory: vision.detectedCategory,
      severity: decision.priority,
      confidence: vision.confidence,
      summary: verification.notes,
    };
  } catch (e) {
    return { state: "failed", error: e instanceof Error ? e.message : String(e), at: new Date().toISOString() };
  }
}
