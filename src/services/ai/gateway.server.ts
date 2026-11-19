import { createGoogleGenerativeAI } from "@ai-sdk/google";
import {
  APICallError,
  Output,
  generateText,
  type UserContent,
} from "ai";
import type { z } from "zod/v4";

export const AI_MODEL = "gemini-3.8-flash";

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

  return {
    provider,
    getRunId: (): string | undefined => undefined,
  };
}

export type GatewaySession = ReturnType<
  typeof createGatewaySession
>;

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
  try {
    const result = await generateText({
      model: session.provider(AI_MODEL),
      system: opts.instructions,
      messages: [
        {
          role: "user",
          content: opts.content,
        },
      ],
      output: Output.object({
        schema: opts.schema,
      }),
      maxRetries: 1,
    });

    return result.output as z.infer<S>;
  } catch (error) {
    if (APICallError.isInstance(error)) {
      throw new AiGatewayError(
        error.message,
        error.statusCode ?? null
      );
    }

    throw new AiGatewayError(
      error instanceof Error
        ? error.message
        : String(error),
      null
    );
  }
}