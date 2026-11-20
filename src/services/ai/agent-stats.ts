import { AGENT_IDS, type AgentId } from "@/lib/domain/ai-schemas";

export interface AgentRunRow {
  agent: string;
  state: string;
  started_at: string;
  finished_at: string | null;
}

export type AgentDisplayState = "untested" | "running" | "completed" | "failed" | "skipped";

export interface AgentStat {
  agent: AgentId;
  total: number;
  completed: number;
  failed: number;
  running: number;
  lastRunAt: string | null;
  lastState: AgentDisplayState;
  avgDurationMs: number | null;
}

/** Aggregates real agent_runs rows (newest first or any order) into per-agent statistics. */
export function summarizeAgentRuns(rows: AgentRunRow[]): AgentStat[] {
  return AGENT_IDS.map((agent) => {
    const runs = rows.filter((r) => r.agent === agent).sort((a, b) => b.started_at.localeCompare(a.started_at));
    const done = runs.filter((r) => r.state === "completed" && r.finished_at);
    const durations = done.map((r) => new Date(r.finished_at!).getTime() - new Date(r.started_at).getTime()).filter((d) => d >= 0);
    const latest = runs[0];
    const running = runs.filter((r) => r.state === "running").length;
    let lastState: AgentDisplayState = "untested";
    if (latest) {
      lastState = running > 0 ? "running" : latest.state === "completed" || latest.state === "failed" || latest.state === "skipped" ? latest.state : "running";
    }
    return {
      agent,
      total: runs.length,
      completed: runs.filter((r) => r.state === "completed").length,
      failed: runs.filter((r) => r.state === "failed").length,
      running,
      lastRunAt: latest ? (latest.finished_at ?? latest.started_at) : null,
      lastState,
      avgDurationMs: durations.length ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length) : null,
    };
  });
}
