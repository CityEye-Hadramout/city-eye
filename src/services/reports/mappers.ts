import type { Database, Json } from "@/integrations/supabase/types";
import { roundCoord } from "@/lib/domain/geo";
import type {
  AiAnalysisState,
  CategoryId,
  Priority,
  PublicReport,
  Report,
  ReportStatus,
  TimelineEntry,
  TrackedReport,
} from "@/lib/domain/types";

export type ReportRow = Database["public"]["Tables"]["reports"]["Row"];
export type EventRow = Database["public"]["Tables"]["report_events"]["Row"];

export interface AiReview {
  outcome: "accepted" | "rejected";
  at: string;
  note: string | null;
  appliedPriority: Priority | null;
}

export function parseAi(ai: Json | null): AiAnalysisState {
  if (ai && typeof ai === "object" && !Array.isArray(ai) && typeof (ai as { state?: unknown }).state === "string") {
    return ai as unknown as AiAnalysisState;
  }
  return { state: "not_configured" };
}

export function toTimeline(events: Pick<EventRow, "status" | "at" | "note">[]): TimelineEntry[] {
  return [...events]
    .sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""))
    .map((e) => ({ status: e.status as ReportStatus, at: e.at ?? "", note: e.note ?? undefined }));
}

/** Public map shape: drops description, photo, tracking code and reporter details. */
export function toPublicReport(r: Pick<ReportRow, "id" | "category" | "status" | "priority" | "lat" | "lng" | "address" | "created_at" | "is_demo">): PublicReport {
  return {
    id: r.id,
    category: r.category as CategoryId,
    status: r.status as ReportStatus,
    priority: r.priority as Priority,
    location: { lat: roundCoord(r.lat), lng: roundCoord(r.lng), address: r.address ? r.address.slice(0, 80) : undefined },
    createdAt: r.created_at ?? "",
    isDemo: r.is_demo,
  };
}

/** Citizen tracking shape: their own text/photo/status, no reporter contact or AI details. */
export function toTrackedReport(r: ReportRow, events: EventRow[], imageUrl: string | null): TrackedReport {
  return {
    code: r.code,
    category: r.category as CategoryId,
    description: r.description,
    imageUrl,
    location: { lat: r.lat, lng: r.lng, address: r.address ?? undefined },
    status: r.status as ReportStatus,
    priority: r.priority as Priority,
    createdAt: r.created_at ?? "",
    updatedAt: r.updated_at ?? "",
    timeline: toTimeline(events),
    aiState: parseAi(r.ai).state,
    isDemo: r.is_demo,
  };
}

export type AdminReport = Report & { review: AiReview | null };

export function toAdminReport(r: ReportRow, events: EventRow[], imageUrl: string | null): AdminReport {
  return {
    id: r.id,
    code: r.code,
    category: r.category as CategoryId,
    description: r.description,
    imageUrl,
    location: { lat: r.lat, lng: r.lng, address: r.address ?? undefined },
    reporterName: r.reporter_name ?? undefined,
    reporterContact: r.reporter_contact ?? undefined,
    status: r.status as ReportStatus,
    priority: r.priority as Priority,
    createdAt: r.created_at ?? "",
    updatedAt: r.updated_at ?? "",
    timeline: toTimeline(events),
    ai: parseAi(r.ai),
    isDemo: r.is_demo,
    review: (r.ai_review as unknown as AiReview | null) ?? null,
  };
}
