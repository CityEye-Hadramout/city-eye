import { describe, expect, it } from "vitest";
import { isTransientAiError } from "./retry-policy";

describe("isTransientAiError", () => {
  it("retries Gemini's temporary high-demand error", () => {
    expect(isTransientAiError(503, "This model is currently experiencing high demand.")).toBe(true);
    expect(isTransientAiError(null, "This model is currently experiencing high demand. Please try again later.")).toBe(true);
  });
  it("retries rate limits and server errors", () => {
    expect(isTransientAiError(429, "quota")).toBe(true);
    expect(isTransientAiError(500, "internal")).toBe(true);
  });
  it("does not retry invalid keys, permission or bad requests", () => {
    expect(isTransientAiError(400, "invalid argument")).toBe(false);
    expect(isTransientAiError(401, "API key not valid")).toBe(false);
    expect(isTransientAiError(403, "permission denied")).toBe(false);
  });
});
