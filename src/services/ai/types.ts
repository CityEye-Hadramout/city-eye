import type { CategoryId, Priority, Report } from "@/lib/domain/types";

/** Contracts for the four collaborating agents. Implementations plug into ./pipeline.ts. */

export type AgentId = "vision" | "verification" | "decision" | "monitoring";

export type AgentRuntimeStatus = "not_configured" | "ready" | "error";

export interface VisionResult {
  detectedCategory: CategoryId;
  severity: Priority;
  confidence: number; // 0..1, reported by the model
  visualFindings: string[];
}

export interface VerificationResult {
  consistent: boolean; // image vs. description vs. category
  duplicateOf?: string; // report id
  notes: string;
}

export interface DecisionResult {
  priority: Priority;
  suggestedDepartment: string;
  plan: string[];
}

export interface MonitoringResult {
  escalate: boolean;
  reason?: string;
}

export interface AgentContext {
  report: Report;
  nearby: Report[];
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
  check(ctx: AgentContext): Promise<MonitoringResult>;
}

export interface AgentProvider {
  readonly name: string;
  readonly configured: boolean;
  vision?: VisionAgent;
  verification?: VerificationAgent;
  decision?: DecisionAgent;
  monitoring?: MonitoringAgent;
}
