import { describe, expect, it } from "vitest";
import { MAX_ATTEMPTS, STALE_MS, staleNext } from "./stale-policy";

const t0 = Date.parse("2026-11-22T10:00:00Z");
const running = (attempts?: number) => ({ state: "running" as const, startedAt: new Date(t0).toISOString(), stage: "verification" as const, pipelineId: "p1", attempts });

describe("staleNext", () => {
  it("leaves a run alone while it is still within 15 minutes", () => {
    expect(staleNext(running(1), t0 + STALE_MS - 1000)).toBeNull();
  });
  it("puts an interrupted run back in the queue, keeping its attempt count", () => {
    expect(staleNext(running(1), t0 + STALE_MS + 1000)).toMatchObject({ state: "queued", attempts: 1 });
  });
  it("marks the report failed after 3 interrupted attempts so it never stays stuck", () => {
    expect(MAX_ATTEMPTS).toBe(3);
    expect(staleNext(running(3), t0 + STALE_MS + 1000)).toMatchObject({ state: "failed", stage: "verification" });
  });
  it("measures from the last agent start, so a long but active run is not interrupted", () => {
    const active = { ...running(1), heartbeatAt: new Date(t0 + STALE_MS).toISOString() };
    expect(staleNext(active, t0 + STALE_MS + 60_000)).toBeNull();
  });
  it("ignores reports that are not running", () => {
    expect(staleNext({ state: "queued", queuedAt: new Date(t0).toISOString() }, t0 + STALE_MS * 5)).toBeNull();
  });
});
