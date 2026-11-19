// Server-only: Lovable AI Gateway access (OpenAI Responses via the AI SDK).
import { createOpenAI } from "@ai-sdk/openai";
import { APICallError, NoObjectGeneratedError, Output, streamText, type UserContent } from "ai";
import type { z } from "zod/v4";

/** Low-cost multimodal (text + image) model chosen for the academic prototype (verified in the gateway model list). */
export const AI_MODEL = "openai/gpt-6-luna";
const GATEWAY_BASE_URL = "https://ai.gateway.lovable.dev/v1";
const RUN_ID_HEADER = "X-Lovable-AIG-Run-ID";

export class AiGatewayError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = "AiGatewayError";
  }
  /** 401/402/403: account or credit problems — stop background work instead of retrying. */
  get isBlocking() {
    return this.status === 401 || this.status === 402 || this.status === 403;
  }
}

export function isAiConfigured(): boolean {
  return !!process.env["LOVABLE_API_KEY"];
}

/** One gateway session per pipeline so its calls share a gateway run id. */
export function createGatewaySession() {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new AiGatewayError("LOVABLE_API_KEY is not configured", null);
  let runId: string | undefined;
  const runIdFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    if (runId && !headers.has(RUN_ID_HEADER)) headers.set(RUN_ID_HEADER, runId);
    const response = await fetch(input, { ...init, headers });
    runId ??= response.headers.get(RUN_ID_HEADER)?.trim() || undefined;
    return response;
  };
  const provider = createOpenAI({
    baseURL: GATEWAY_BASE_URL,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch,
  });
  return { provider, getRunId: () => runId };
}
export type GatewaySession = ReturnType<typeof createGatewaySession>;

function toGatewayError(e: unknown): AiGatewayError {
  if (e instanceof AiGatewayError) return e;
  if (APICallError.isInstance(e)) {
    const body = (e.responseBody ?? "").slice(0, 400);
    return new AiGatewayError(`AI gateway request failed [${e.statusCode ?? "?"}]: ${body || e.message}`, e.statusCode ?? null);
  }
  if (NoObjectGeneratedError.isInstance(e)) {
    return new AiGatewayError("The model response did not match the expected structure", null);
  }
  const cause = (e as { cause?: unknown })?.cause;
  if (cause && cause !== e) return toGatewayError(cause);
  return new AiGatewayError(e instanceof Error ? e.message : String(e), null);
}

const isTransient = (e: AiGatewayError) => e.status === 429 || (e.status !== null && e.status >= 500);

/** Structured call with one bounded retry for transient (429/5xx) failures only. */
export async function structuredCall<S extends z.ZodType>(
  session: GatewaySession,
  opts: { schema: S; instructions: string; content: UserContent; effort?: "low" | "medium" },
): Promise<z.infer<S>> {
  try {
    return await structuredCallOnce(session, opts);
  } catch (e) {
    const err = toGatewayError(e);
    if (!isTransient(err)) throw err;
    await new Promise((r) => setTimeout(r, 2000));
    return structuredCallOnce(session, opts);
  }
}

/** Streams a structured-output Responses call and returns the parsed object. */
async function structuredCallOnce<S extends z.ZodType>(
  session: GatewaySession,
  opts: { schema: S; instructions: string; content: UserContent; effort?: "low" | "medium" },
): Promise<z.infer<S>> {
  let streamError: unknown;
  const result = streamText({
    model: session.provider.responses(AI_MODEL),
    instructions: opts.instructions,
    messages: [{ role: "user", content: opts.content }],
    output: Output.object({ schema: opts.schema }),
    onError: ({ error }) => {
      streamError = error;
    },
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: opts.effort ?? "low",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
  });
  try {
    const output = await result.output;
    if (output == null) throw new AiGatewayError("The model returned an empty response", null);
    return output as z.infer<S>;
  } catch (e) {
    throw toGatewayError(streamError ?? e);
  }
}
