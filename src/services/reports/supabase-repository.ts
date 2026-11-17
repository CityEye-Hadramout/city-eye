/**
 * Supabase adapter — NOT ACTIVE. Implement this once a database is connected, then return it
 * from `getReportRepository()` in ./index.ts. No page code needs to change.
 *
 * Suggested schema (public.reports):
 *   id uuid pk default gen_random_uuid(), code text unique not null,
 *   category text not null, description text not null, image_path text,
 *   lat double precision not null, lng double precision not null, address text,
 *   reporter_name text, reporter_contact text,
 *   status text not null default 'submitted', priority text not null default 'unset',
 *   ai jsonb not null default '{"state":"not_configured"}',
 *   created_at timestamptz default now(), updated_at timestamptz default now()
 * public.report_events (report_id fk, status, note, at) for the timeline.
 * Photos go to a storage bucket ("report-images"); store only the path in the row.
 * Admin writes must be protected by a roles table + RLS (never client-side checks).
 */
import type { ReportRepository } from "./repository";

export function createSupabaseReportRepository(): ReportRepository {
  throw new Error("Supabase is not connected yet. Use the local repository.");
}
