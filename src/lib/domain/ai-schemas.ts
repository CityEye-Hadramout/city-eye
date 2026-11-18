/**
 * Output schemas for the four agents. Shared by the server (model structured output) and the UI
 * (typed rendering). Strict-mode friendly: every field required, optional values nullable.
 */
import { z } from "zod/v4";
import { CATEGORY_IDS } from "./types";

export const AGENT_IDS = ["vision", "verification", "decision", "monitoring"] as const;
export type AgentId = (typeof AGENT_IDS)[number];

const severity = z.enum(["low", "medium", "high", "critical"]);

export const visionSchema = z.object({
  detectedCategory: z.enum([...CATEGORY_IDS, "unclear"]),
  matchesReportedCategory: z.boolean(),
  severity,
  confidence: z.number(),
  imageAssessment: z.enum(["clear", "unclear", "not_provided", "unrelated"]),
  visualFindings: z.array(z.string()),
  summary: z.string(),
});
export type VisionOutput = z.infer<typeof visionSchema>;

export const verificationSchema = z.object({
  consistent: z.boolean(),
  consistencyScore: z.number(),
  issues: z.array(z.string()),
  possibleDuplicateId: z.string().nullable(),
  duplicateReason: z.string().nullable(),
  recommendation: z.enum(["accept", "needs_review", "likely_duplicate", "suspected_invalid"]),
  notes: z.string(),
});
export type VerificationOutput = z.infer<typeof verificationSchema>;

export const decisionSchema = z.object({
  recommendedPriority: severity,
  department: z.string(),
  actions: z.array(z.string()),
  responseWindowDays: z.number(),
  rationale: z.string(),
});
export type DecisionOutput = z.infer<typeof decisionSchema>;

export const monitoringSweepSchema = z.object({
  summary: z.string(),
  alerts: z.array(
    z.object({
      reportId: z.string(),
      level: z.enum(["watch", "escalate"]),
      reason: z.string(),
    }),
  ),
  recommendations: z.array(z.string()),
});
export type MonitoringSweepAiOutput = z.infer<typeof monitoringSweepSchema>;

/** Rule-based follow-up registered by the Monitoring agent at the end of each report pipeline. */
export interface ReportMonitoringOutput {
  followUpDueAt: string;
  responseWindowDays: number;
  nearbyOpenSameCategory: number;
  recurring: boolean;
  note: string;
}

export interface OverdueItem {
  reportId: string;
  category: (typeof CATEGORY_IDS)[number];
  priority: string;
  ageDays: number;
  slaDays: number;
  address: string | null;
}

export interface Hotspot {
  category: (typeof CATEGORY_IDS)[number];
  count: number;
  center: { lat: number; lng: number };
  address: string | null;
}

export interface MonitoringSweepOutput {
  stats: { open: number; overdue: number; analyzed: number; hotspots: number };
  overdue: OverdueItem[];
  hotspots: Hotspot[];
  ai: MonitoringSweepAiOutput | null;
  aiNote: string | null;
}
