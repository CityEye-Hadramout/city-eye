import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import { requireAdmin } from "@/lib/admin-middleware";
import { summarizeAgentRuns, type AgentRunRow, type AgentStat } from "./agent-stats";

export interface AgentsOverview {
  configured: boolean;
  provider: string;
  model: string | null;
  queued: number;
  analyzing: number;
  analyzed: number;
  failedReports: number;
  agents: AgentStat[];
  checkedAt: string;
}

/** Public, aggregate-only view of real agent executions (no report content). */
export const getAgentsOverview = createServerFn({ method: "GET" }).handler(async (): Promise<AgentsOverview> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { isAiConfigured, AI_MODEL } = await import("./gateway.server");
  const [runsRes, repRes] = await Promise.all([
    supabaseAdmin.from("agent_runs").select("agent, state, started_at, finished_at").order("started_at", { ascending: false }).limit(2000),
    supabaseAdmin.from("reports").select("ai->>state").eq("is_demo", false).limit(5000),
  ]);
  if (runsRes.error || repRes.error) throw new Error("تعذر تحميل سجل تشغيل الوكلاء");
  const states = (repRes.data ?? []) as unknown as { state: string | null }[];
  const configured = isAiConfigured();
  return {
    configured,
    provider: "Google Gemini",
    model: configured ? AI_MODEL : null,
    queued: states.filter((s) => s.state === "queued").length,
    analyzing: states.filter((s) => s.state === "running").length,
    analyzed: states.filter((s) => s.state === "completed").length,
    failedReports: states.filter((s) => s.state === "failed").length,
    agents: summarizeAgentRuns((runsRes.data ?? []) as AgentRunRow[]),
    checkedAt: new Date().toISOString(),
  };
});

export interface AgentRunDetail {
  id: string;
  agent: string;
  state: string;
  trigger: string;
  model: string | null;
  input: Json | null;
  output: Json | null;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
  pipelineId: string | null;
}

/** Admin-only: the real execution records for one report (RLS restricts to admins). */
export const getReportAgentRuns = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .inputValidator((d: unknown) => z.object({ reportId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<AgentRunDetail[]> => {
    const { data: rows, error } = await context.supabase
      .from("agent_runs")
      .select("id, agent, state, trigger, model, input, output, error, started_at, finished_at, pipeline_id")
      .eq("report_id", data.reportId)
      .order("started_at", { ascending: true })
      .limit(60);
    if (error) throw new Error("تعذر تحميل سجل الوكلاء");
    return (rows ?? []).map((r) => ({
      id: r.id,
      agent: r.agent,
      state: r.state,
      trigger: r.trigger,
      model: r.model,
      input: r.input,
      output: r.output,
      error: r.error,
      startedAt: r.started_at,
      finishedAt: r.finished_at,
      pipelineId: r.pipeline_id,
    }));
  });
