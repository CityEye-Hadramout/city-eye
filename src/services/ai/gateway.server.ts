import { createGoogleGenerativeAI } from "@ai-sdk/google";
import {
  APICallError,
  Output,
  RetryError,
  generateText,
  type UserContent,
} from "ai";
import type { z } from "zod/v4";
import { isTransientAiError, RETRY_DELAYS_MS } from "./retry-policy";

export const AI_MODEL = "gemini-3.8-flash";
/** Image-capable Gemini models tried, in order, only after the primary model keeps failing temporarily. */
export const FALLBACK_MODELS = ["gemini-3.7-flash", "gemini-3.5-flash"] as const;

export class AiGatewayError extends Error {
  constructor(
    message: string,
    readonly status: number | null
  ) {
    super(message);
    this.name = "AiGatewayError";
  }

  get isBlocking() {
    return (
      this.status === 401 ||
      this.status === 402 ||
      this.status === 403
    );
  }
}

export function isAiConfigured(): boolean {
  return !!process.env["GEMINI_API_KEY"];
}

export function createGatewaySession() {
  const apiKey = process.env["GEMINI_API_KEY"];

  if (!apiKey) {
    throw new AiGatewayError(
      "GEMINI_API_KEY is not configured",
      null
    );
  }

  const provider = createGoogleGenerativeAI({
    apiKey,
  });

  const session = {
    provider,
    /** Model that produced the most recent successful answer (primary or fallback). */
    lastModel: AI_MODEL as string,
    getRunId: (): string | undefined => undefined,
  };
  return session;
}

export type GatewaySession = ReturnType<
  typeof createGatewaySession
>;

function toGatewayError(error: unknown): AiGatewayError {
  const inner = RetryError.isInstance(error) ? error.lastError : error;
  if (APICallError.isInstance(inner)) {
    return new AiGatewayError(inner.message, inner.statusCode ?? null);
  }
  return new AiGatewayError(inner instanceof Error ? inner.message : String(inner), null);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function structuredCall<
  S extends z.ZodType
>(
  session: GatewaySession,
  opts: {
    schema: S;
    instructions: string;
    content: UserContent;
    effort?: "low" | "medium";
  }
): Promise<z.infer<S>> {
  const call = async (model: string) => {
    const result = await generateText({
      model: session.provider(model),
      system: opts.instructions,
      messages: [{ role: "user", content: opts.content }],
      output: Output.object({ schema: opts.schema }),
      maxRetries: 0, // retries are handled below so temporary and permanent errors are treated differently
    });
    session.lastModel = model;
    return result.output as z.infer<S>;
  };

  const attempts: string[] = [];
  let last: AiGatewayError | null = null;

  // 1) Primary model, with short delays between attempts on temporary errors only.
  for (let i = 0; i <= RETRY_DELAYS_MS.length; i++) {
    try {
      return await call(AI_MODEL);
    } catch (e) {
      last = toGatewayError(e);
      attempts.push(AI_MODEL);
      if (!isTransientAiError(last.status, last.message)) throw last;
      if (i < RETRY_DELAYS_MS.length) await sleep(RETRY_DELAYS_MS[i]!);
    }
  }

  // 2) Still busy: try the image-capable fallback models once each.
  for (const model of FALLBACK_MODELS) {
    try {
      return await call(model);
    } catch (e) {
      last = toGatewayError(e);
      attempts.push(model);
      if (!isTransientAiError(last.status, last.message)) break;
    }
  }

  const tried = [...new Set(attempts)].join("، ");
  throw new AiGatewayError(
    `النموذج مشغول مؤقتًا بعد ${attempts.length} محاولات (${tried}). آخر خطأ: ${last?.message ?? "غير معروف"}`,
    last?.status ?? null
  );
}
