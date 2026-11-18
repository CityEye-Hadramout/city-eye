import type { AiAnalysisState } from "@/lib/domain/types";
import type { AgentContext, AgentProvider, PipelineHooks } from "./types";

function errMessage(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Orchestrates Vision → Verification → Decision → Monitoring. Each agent receives the real
 * outputs of the previous ones. Returns `not_configured` without producing anything when no
 * provider is connected — the app never fabricates analysis.
 */
export async function runAgentPipeline(
  provider: AgentProvider,
  ctx: AgentContext,
  pipelineId: string,
  hooks: PipelineHooks = {},
): Promise<AiAnalysisState> {
  const { vision: va, verification: vr, decision: da, monitoring: ma } = provider;
  if (!provider.configured || !va || !vr || !da || !ma) return { state: "not_configured" };

  let stage: "vision" | "verification" | "decision" | "monitoring" = "vision";
  try {
    await hooks.onAgentStart?.("vision", { category: ctx.report.category, hasImage: !!ctx.imageDataUrl });
    const vision = await va.analyze(ctx);
    await hooks.onAgentDone?.("vision", vision);

    stage = "verification";
    await hooks.onAgentStart?.("verification", { vision, nearbyCount: ctx.nearby.length });
    const verification = await vr.verify(ctx, vision);
    await hooks.onAgentDone?.("verification", verification);

    stage = "decision";
    await hooks.onAgentStart?.("decision", { vision, verification });
    const decision = await da.plan(ctx, vision, verification);
    await hooks.onAgentDone?.("decision", decision);

    stage = "monitoring";
    await hooks.onAgentStart?.("monitoring", { decision });
    const monitoring = await ma.check(ctx, decision);
    await hooks.onAgentDone?.("monitoring", monitoring);

    return {
      state: "completed",
      at: new Date().toISOString(),
      model: provider.model ?? provider.name,
      pipelineId,
      vision,
      verification,
      decision,
      monitoring,
    };
  } catch (e) {
    const error = errMessage(e);
    await hooks.onAgentFail?.(stage, error);
    return { state: "failed", at: new Date().toISOString(), stage, error, pipelineId };
  }
}
