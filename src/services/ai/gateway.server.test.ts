import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];
let failFor: (model: string) => Error | null = () => null;

vi.mock("@ai-sdk/google", () => ({ createGoogleGenerativeAI: () => (model: string) => model }));
vi.mock("./retry-policy", async (orig) => ({ ...(await orig<typeof import("./retry-policy")>()), RETRY_DELAYS_MS: [0, 0] }));
vi.mock("ai", async (orig) => {
  const real = await orig<typeof import("ai")>();
  return {
    ...real,
    generateText: async ({ model }: { model: string }) => {
      calls.push(model);
      const err = failFor(model);
      if (err) throw err;
      return { output: { ok: true } };
    },
  };
});

const { structuredCall, createGatewaySession, AI_MODEL, FALLBACK_MODELS } = await import("./gateway.server");
const highDemand = () => new Error("This model is currently experiencing high demand. Please try again later.");
const { z } = await import("zod/v4");
const opts = { schema: z.object({ ok: z.boolean() }), instructions: "x", content: "y" as never };

describe("structuredCall retry and fallback", () => {
  beforeEach(() => {
    calls.length = 0;
    process.env["GEMINI_API_KEY"] = "test";
  });

  it("retries the primary model on high demand, then succeeds without a fallback", async () => {
    let n = 0;
    failFor = (m) => (m === AI_MODEL && n++ < 2 ? highDemand() : null);
    const s = createGatewaySession();
    await structuredCall(s, opts);
    expect(calls).toEqual([AI_MODEL, AI_MODEL, AI_MODEL]);
    expect(s.lastModel).toBe(AI_MODEL);
  });

  it("switches to the first fallback Gemini model after 3 busy attempts on the primary", async () => {
    failFor = (m) => (m === AI_MODEL ? highDemand() : null);
    const s = createGatewaySession();
    await structuredCall(s, opts);
    expect(calls).toEqual([AI_MODEL, AI_MODEL, AI_MODEL, FALLBACK_MODELS[0]]);
    expect(s.lastModel).toBe(FALLBACK_MODELS[0]);
  });

  it("does not retry a permanent error such as an invalid key", async () => {
    failFor = () => new Error("API key not valid");
    // A plain Error without status is only retried when its text looks temporary.
    await expect(structuredCall(createGatewaySession(), opts)).rejects.toThrow("API key not valid");
    expect(calls).toEqual([AI_MODEL]);
  });

  it("reports every model tried when all of them stay busy", async () => {
    failFor = () => highDemand();
    await expect(structuredCall(createGatewaySession(), opts)).rejects.toThrow(/5 محاولات/);
    expect(calls).toEqual([AI_MODEL, AI_MODEL, AI_MODEL, ...FALLBACK_MODELS]);
  });
});
