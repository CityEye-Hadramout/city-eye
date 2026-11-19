import type {
  AgentId,
  DecisionOutput,
  ReportMonitoringOutput,
  VerificationOutput,
  VisionOutput,
} from "@/lib/domain/ai-schemas";
import type { CategoryId, Report } from "@/lib/domain/types";

/** Contracts for the four collaborating agents. Implementations plug into ./pipeline.ts. */

export type { AgentId };
export type AgentRuntimeStatus = "not_configured" | "ready" | "error";

export type VisionResult = VisionOutput;
export type VerificationResult = VerificationOutput;
export type DecisionResult = DecisionOutput;
export type MonitoringResult = ReportMonitoringOutput;

export interface NearbyReport {
  id: string;
  category: CategoryId;
  status: string;
  distanceM: number;
  createdAt: string;
  description: string;
}

export interface AgentContext {
  report: Pick<Report, "id" | "category" | "description" | "location" | "createdAt" | "status" | "priority">;
  /** data: URL of the citizen photo, when one was uploaded. */
  imageDataUrl: string | null;
  nearby: NearbyReport[];
  /** Monitoring findings fed back to the Decision agent on an admin-requested reconsideration. */
  monitoringFeedback?: string | undefined;
}

export interface VisionAgent {
  analyze(ctx: AgentContext): Promise<VisionResult>;
}
export interface VerificationAgent {
  verify(ctx: AgentContext, vision: VisionResult): Promise<VerificationResult>;
}
export interface DecisionAgent {
  plan(ctx: AgentContext, vision: VisionResult, verification: VerificationResult): Promise<DecisionResult>;
}
export interface MonitoringAgent {
  check(ctx: AgentContext, decision: DecisionResult): Promise<MonitoringResult>;
}

export interface AgentProvider {
  readonly name: string;
  readonly model: string | null;
  readonly configured: boolean;
  vision?: VisionAgent | undefined;
  verification?: VerificationAgent | undefined;
  decision?: DecisionAgent | undefined;
  monitoring?: MonitoringAgent | undefined;
}

export interface PipelineHooks {
  onAgentStart?(agent: AgentId, input: unknown): Promise<void> | void;
  onAgentDone?(agent: AgentId, output: unknown): Promise<void> | void;
  onAgentFail?(agent: AgentId, error: string): Promise<void> | void;
}
