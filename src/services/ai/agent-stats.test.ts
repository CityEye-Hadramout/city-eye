import { describe, expect, it } from "vitest";
import { summarizeAgentRuns } from "./agent-stats";

describe("summarizeAgentRuns", () => {
  it("reports untested agents with zero counts when there are no runs", () => {
    const stats = summarizeAgentRuns([]);
    expect(stats.map((s) => s.agent)).toEqual(["vision", "verification", "decision", "monitoring"]);
    expect(stats.every((s) => s.total === 0 && s.lastState === "untested" && s.lastRunAt === null)).toBe(true);
  });

  it("counts successes and failures and uses the newest run for the last state and time", () => {
    const stats = summarizeAgentRuns([
      { agent: "vision", state: "completed", started_at: "2026-11-19T10:00:00Z", finished_at: "2026-11-19T10:00:04Z" },
      { agent: "vision", state: "failed", started_at: "2026-11-19T11:00:00Z", finished_at: "2026-11-19T11:00:01Z" },
      { agent: "decision", state: "completed", started_at: "2026-11-19T09:00:00Z", finished_at: "2026-11-19T09:00:02Z" },
    ]);
    const vision = stats.find((s) => s.agent === "vision")!;
    expect(vision.completed).toBe(1);
    expect(vision.failed).toBe(1);
    expect(vision.lastState).toBe("failed");
    expect(vision.lastRunAt).toBe("2026-11-19T11:00:01Z");
    expect(vision.avgDurationMs).toBe(4000);
    expect(stats.find((s) => s.agent === "verification")!.lastState).toBe("untested");
  });

  it("shows an agent as running while any of its runs is in progress", () => {
    const stats = summarizeAgentRuns([
      { agent: "monitoring", state: "running", started_at: "2026-11-19T12:00:00Z", finished_at: null },
      { agent: "monitoring", state: "completed", started_at: "2026-11-19T08:00:00Z", finished_at: "2026-11-19T08:00:01Z" },
    ]);
    expect(stats.find((s) => s.agent === "monitoring")!.lastState).toBe("running");
  });
});
