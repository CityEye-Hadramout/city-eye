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
 * AI analysis slot. Stays `not_configured` until a real multimodal provider is connected.
 * The UI must never show analysis content unless `state === "completed"` from a real provider.
 */
export type AiAnalysisState =
  | { state: "not_configured" }
  | { state: "queued"; queuedAt: string }
  | { state: "failed"; error: string; at: string }
  | {
      state: "completed";
      provider: string;
      at: string;
      detectedCategory?: CategoryId | undefined;
      severity?: Priority | undefined;
      confidence?: number | undefined;
      summary?: string | undefined;
    };

export interface Report {
  id: string;
  code: string; // public tracking code, e.g. CE-7K3QP9
  category: CategoryId;
  description: string;
  imageDataUrl?: string | undefined;
  location: GeoPoint & { address?: string | undefined };
  reporterName?: string | undefined;
  reporterContact?: string | undefined;
  status: ReportStatus;
  /** Set by a human administrator. Never inferred automatically before AI integration. */
  priority: Priority;
  createdAt: string;
  updatedAt: string;
  timeline: TimelineEntry[];
  ai: AiAnalysisState;
  /** Sample record shipped for demonstration; can be cleared from the admin dashboard. */
  isDemo?: boolean | undefined;
}

export interface NewReportInput {
  category: CategoryId;
  description: string;
  imageDataUrl?: string | undefined;
  location: GeoPoint & { address?: string | undefined };
  reporterName?: string | undefined;
  reporterContact?: string | undefined;
}
