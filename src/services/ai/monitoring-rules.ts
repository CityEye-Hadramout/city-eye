import type { Hotspot, OverdueItem, ReportMonitoringOutput } from "@/lib/domain/ai-schemas";
import { distanceMeters } from "@/lib/domain/geo";
import type { AiAnalysisState, CategoryId, GeoPoint, Priority, ReportStatus } from "@/lib/domain/types";

/** Response windows (days) used by the Monitoring agent to flag delays. */
export const SLA_DAYS: Record<Exclude<Priority, "unset">, number> = { critical: 1, high: 3, medium: 7, low: 14 };
export const HOTSPOT_RADIUS_M = 400;
export const DUPLICATE_RADIUS_M = 500;

export interface MonitoredReport {
  id: string;
  category: CategoryId;
  status: ReportStatus;
  priority: Priority;
  createdAt: string;
  location: GeoPoint & { address?: string | null | undefined };
  ai: AiAnalysisState;
}

export const isOpen = (s: ReportStatus) => s !== "resolved" && s !== "rejected";

/** Admin priority wins; otherwise the Decision agent's recommendation; otherwise medium. */
export function effectivePriority(r: Pick<MonitoredReport, "priority" | "ai">): Exclude<Priority, "unset"> {
  if (r.priority !== "unset") return r.priority;
  if (r.ai.state === "completed") return r.ai.decision.recommendedPriority;
  return "medium";
}

export function ageDays(createdAt: string, now: number): number {
  return Math.max(0, (now - new Date(createdAt).getTime()) / 86_400_000);
}

export function findOverdue(reports: MonitoredReport[], now: number): OverdueItem[] {
  return reports
    .filter((r) => isOpen(r.status))
    .map((r) => {
      const p = effectivePriority(r);
      return {
        reportId: r.id,
        category: r.category,
        priority: p,
        ageDays: Math.round(ageDays(r.createdAt, now) * 10) / 10,
        slaDays: SLA_DAYS[p],
        address: r.location.address ?? null,
      };
    })
    .filter((o) => o.ageDays > o.slaDays)
    .sort((a, b) => b.ageDays / b.slaDays - a.ageDays / a.slaDays);
}

/** Greedy clustering of open reports of the same category within HOTSPOT_RADIUS_M. */
export function findHotspots(reports: MonitoredReport[], minCount = 2): Hotspot[] {
  const open = reports.filter((r) => isOpen(r.status));
  const used = new Set<string>();
  const out: Hotspot[] = [];
  for (const seed of open) {
    if (used.has(seed.id)) continue;
    const members = open.filter(
      (r) => !used.has(r.id) && r.category === seed.category && distanceMeters(seed.location, r.location) <= HOTSPOT_RADIUS_M,
    );
    if (members.length < minCount) continue;
    members.forEach((m) => used.add(m.id));
    out.push({
      category: seed.category,
      count: members.length,
      center: {
        lat: members.reduce((s, m) => s + m.location.lat, 0) / members.length,
        lng: members.reduce((s, m) => s + m.location.lng, 0) / members.length,
      },
      address: seed.location.address ?? null,
    });
  }
  return out.sort((a, b) => b.count - a.count);
}

/** Follow-up registration for a single report at the end of its pipeline. */
export function registerFollowUp(
  report: MonitoredReport,
  recommendedPriority: Exclude<Priority, "unset">,
  responseWindowDays: number,
  others: MonitoredReport[],
  now: number,
): ReportMonitoringOutput {
  const windowDays = Math.min(Math.max(Math.round(responseWindowDays) || SLA_DAYS[recommendedPriority], 1), 60);
  const nearby = others.filter(
    (o) => o.id !== report.id && o.category === report.category && isOpen(o.status) && distanceMeters(o.location, report.location) <= HOTSPOT_RADIUS_M,
  ).length;
  return {
    followUpDueAt: new Date(now + windowDays * 86_400_000).toISOString(),
    responseWindowDays: windowDays,
    nearbyOpenSameCategory: nearby,
    recurring: nearby >= 1,
    note:
      nearby >= 1
        ? `توجد ${nearby} بلاغات مفتوحة من الفئة نفسها ضمن ${HOTSPOT_RADIUS_M} متر — مشكلة متكررة في المنطقة.`
        : "لا توجد بلاغات مفتوحة مشابهة قريبة. سيُتابع البلاغ حتى موعد المراجعة.",
  };
}
