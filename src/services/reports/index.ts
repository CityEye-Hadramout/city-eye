import { LocalReportRepository } from "./local-repository";
import type { ReportRepository } from "./repository";

let instance: ReportRepository | null = null;

/** Single entry point for report storage. Swap to the Supabase adapter here later. */
export function getReportRepository(): ReportRepository {
  if (!instance) instance = new LocalReportRepository();
  return instance;
}

export type { ReportRepository } from "./repository";
