import { describe, expect, it } from "vitest";
import { isValidTrackingCode, normalizeTrackingCode } from "@/lib/domain/code";
import { runAgentPipeline } from "@/services/ai/pipeline";
import { NOT_CONFIGURED_PROVIDER } from "@/services/ai/provider";
import { LocalReportRepository, type KeyValueStore } from "./local-repository";

function mem(): KeyValueStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}
const input = { category: "water_leak" as const, description: "تسرب مياه من الأنبوب", location: { lat: 14.54, lng: 49.12 } };

describe("LocalReportRepository", () => {
  it("creates a report as submitted, unset priority, AI not configured, with a valid tracking code", async () => {
    const repo = new LocalReportRepository(mem(), { seedDemo: false });
    const r = await repo.create(input);
    expect(r.status).toBe("submitted");
    expect(r.priority).toBe("unset");
    expect(r.ai.state).toBe("not_configured");
    expect(isValidTrackingCode(r.code)).toBe(true);
    expect((await repo.getByCode(r.code.toLowerCase()))?.id).toBe(r.id);
  });

  it("records status changes on the timeline", async () => {
    const repo = new LocalReportRepository(mem(), { seedDemo: false });
    const r = await repo.create(input);
    const u = await repo.updateStatus(r.id, "in_progress", "note");
    expect(u.status).toBe("in_progress");
    expect(u.timeline.map((t) => t.status)).toEqual(["submitted", "in_progress"]);
  });

  it("clearDemo removes only sample reports", async () => {
    const repo = new LocalReportRepository(mem());
    const mine = await repo.create(input);
    await repo.clearDemo();
    const all = await repo.list();
    expect(all.map((r) => r.id)).toEqual([mine.id]);
  });
});

describe("tracking codes", () => {
  it("normalizes user input", () => {
    expect(normalizeTrackingCode(" ce-dema2k ")).toBe("CE-DEMA2K");
    expect(normalizeTrackingCode("dema2k")).toBe("CE-DEMA2K");
  });
});

describe("agent pipeline", () => {
  it("produces no analysis when no AI provider is connected", async () => {
    const repo = new LocalReportRepository(mem(), { seedDemo: false });
    const report = await repo.create(input);
    expect(await runAgentPipeline(NOT_CONFIGURED_PROVIDER, { report, nearby: [] })).toEqual({ state: "not_configured" });
  });
});
