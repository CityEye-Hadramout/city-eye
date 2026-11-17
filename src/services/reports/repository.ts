import type { NewReportInput, Priority, Report, ReportStatus } from "@/lib/domain/types";

/**
 * Storage contract for reports. The UI only talks to this interface, so swapping the
 * browser-local adapter for a Supabase adapter requires no page changes.
 */
export interface ReportRepository {
  readonly kind: "local" | "supabase";
  list(): Promise<Report[]>;
  getByCode(code: string): Promise<Report | null>;
  create(input: NewReportInput): Promise<Report>;
  updateStatus(id: string, status: ReportStatus, note?: string): Promise<Report>;
  updatePriority(id: string, priority: Priority): Promise<Report>;
  remove(id: string): Promise<void>;
  clearDemo(): Promise<void>;
}
