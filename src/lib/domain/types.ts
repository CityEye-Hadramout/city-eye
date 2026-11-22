import type { DecisionOutput, ReportMonitoringOutput, VerificationOutput, VisionOutput } from "./ai-schemas";

/** Core domain model — shared by UI, local storage and the future Supabase/AI adapters. */

export const CATEGORY_IDS = [
  "road_damage",
  "water_leak",
  "garbage",
  "streetlight",
  "flooding",
  "traffic_sign",
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export const STATUS_IDS = [
  "submitted",
  "under_review",
  "verified",
  "in_progress",
  "resolved",
  "rejected",
] as const;
export type ReportStatus = (typeof STATUS_IDS)[number];

export const PRIORITY_IDS = ["unset", "low", "medium", "high", "critical"] as const;
export type Priority = (typeof PRIORITY_IDS)[number];

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface TimelineEntry {
  status: ReportStatus;
  at: string; // ISO date
  note?: string | undefined;
}

/**
 * AI analysis state stored on each report (reports.ai). Written only by the server pipeline.
 * The UI shows agent outputs only when `state === "completed"`.
 */
export type AgentStage = "vision" | "verification" | "decision" | "monitoring";

export type AiAnalysisState =
  | { state: "not_configured" }
  | { state: "skipped"; reason: string }
  | { state: "queued"; queuedAt: string; attempts?: number | undefined }
  | { state: "running"; startedAt: string; stage: AgentStage; pipelineId: string; attempts?: number | undefined; heartbeatAt?: string | undefined }
  | { state: "failed"; at: string; stage: AgentStage | null; error: string; pipelineId?: string | undefined }
  | {
      state: "completed";
      at: string;
      model: string;
      pipelineId: string;
      vision: VisionOutput;
      verification: VerificationOutput;
      decision: DecisionOutput;
      monitoring: ReportMonitoringOutput;
    };

/** Full report, visible to administrators only. */
export interface Report {
  id: string;
  code: string; // private tracking code, e.g. CE-7K3QP9XA
  category: CategoryId;
  description: string;
  imageUrl: string | null; // short-lived signed URL
  location: GeoPoint & { address?: string | undefined };
  reporterName?: string | undefined;
  reporterContact?: string | undefined;
  status: ReportStatus;
  /** Final priority — set by an administrator (AI only recommends). */
  priority: Priority;
  createdAt: string;
  updatedAt: string;
  timeline: TimelineEntry[];
  ai: AiAnalysisState;
  isDemo: boolean;
}

/** Sanitized report for the public map: no text, photo, tracking code or reporter details. */
export interface PublicReport {
  id: string;
  category: CategoryId;
  status: ReportStatus;
  priority: Priority;
  location: GeoPoint & { address?: string | undefined };
  createdAt: string;
  isDemo: boolean;
}

/** What a citizen sees when tracking their own report by code. */
export interface TrackedReport {
  code: string;
  category: CategoryId;
  description: string;
  imageUrl: string | null;
  location: GeoPoint & { address?: string | undefined };
  status: ReportStatus;
  priority: Priority;
  createdAt: string;
  updatedAt: string;
  timeline: TimelineEntry[];
  aiState: AiAnalysisState["state"];
  isDemo: boolean;
}

export interface PublicStats {
  total: number;
  open: number;
  resolved: number;
  analyzed: number;
  demo: number;
}

export interface NewReportInput {
  category: CategoryId;
  description: string;
  imageDataUrl?: string | undefined;
  location: GeoPoint & { address?: string | undefined };
  reporterName?: string | undefined;
  reporterContact?: string | undefined;
}
