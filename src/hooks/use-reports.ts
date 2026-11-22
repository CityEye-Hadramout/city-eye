import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { NewReportInput, Priority, ReportStatus } from "@/lib/domain/types";
import { submitReport, trackReport, listPublicReports, listAdminReports, adminUpdateStatus, adminSetPriority, adminDeleteReport, adminClearDemo, getAdminSession, adminReviewRecommendation, adminRetryAnalysis, startReportAnalysis } from "@/services/reports/reports.functions";
import { getAgentsOverview, getReportAgentRuns } from "@/services/ai/ai.functions";

function useHydratedFlag() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
export async function adminHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("يجب تسجيل الدخول أولاً");
  return { Authorization: `Bearer ${session.access_token}` };
}
export async function verifyAdmin() {
  return getAdminSession({ headers: await adminHeaders() });
}
export const reportKeys = { all: ["reports"] as const, public: ["reports", "public"] as const, admin: ["reports", "admin"] as const, byCode: (code: string) => ["reports", "code", code] as const };
export function useReports() {
  const hydrated = useHydratedFlag();
  return useQuery({ queryKey: reportKeys.public, queryFn: () => listPublicReports(), enabled: hydrated, retry: false });
}
export function useAdminReports() {
  const hydrated = useHydratedFlag();
  return useQuery({
    queryKey: reportKeys.admin,
    queryFn: async () => listAdminReports({ headers: await adminHeaders() }),
    enabled: hydrated,
    retry: false,
    // Keep polling while any analysis is still in progress so results appear without a reload.
    refetchInterval: (q) => (q.state.data?.some((r) => r.ai.state === "queued" || r.ai.state === "running") ? 8000 : false),
  });
}
export function useReportByCode(code: string) {
  const hydrated = useHydratedFlag();
  return useQuery({
    queryKey: reportKeys.byCode(code),
    queryFn: () => trackReport({ data: { code } }),
    enabled: hydrated && code.length >= 3 && code.length <= 20,
    retry: false,
    // Refresh the analysis status automatically while the agents are still working.
    refetchInterval: (q) => (q.state.data && (q.state.data.aiState === "queued" || q.state.data.aiState === "running") ? 25000 : false),
  });
}

/**
 * Starts the four agents in the background for a saved report and refreshes its status when done.
 * Not awaited by the UI; if the page closes, the scheduled queue processor or the next tracking visit resumes it.
 */
export function useStartAnalysis() {
  const qc = useQueryClient();
  return (code: string) => {
    void startReportAnalysis({ data: { code } })
      .catch(() => null)
      .finally(() => qc.invalidateQueries({ queryKey: reportKeys.byCode(code) }));
    setTimeout(() => qc.invalidateQueries({ queryKey: reportKeys.byCode(code) }), 3000);
  };
}
export function useReportMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: reportKeys.all });
  return {
    create: useMutation({ mutationFn: (input: NewReportInput & { submissionKey: string }) => submitReport({ data: { submissionKey: input.submissionKey, category: input.category, description: input.description, lat: input.location.lat, lng: input.location.lng, address: input.location.address, reporterName: input.reporterName, reporterContact: input.reporterContact, imageDataUrl: input.imageDataUrl } }), onSuccess: invalidate }),
    updateStatus: useMutation({ mutationFn: async (data: { id: string; status: ReportStatus; note?: string }) => adminUpdateStatus({ data, headers: await adminHeaders() }), onSuccess: invalidate }),
    updatePriority: useMutation({ mutationFn: async (data: { id: string; priority: Priority }) => adminSetPriority({ data, headers: await adminHeaders() }), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: async (id: string) => adminDeleteReport({ data: { id }, headers: await adminHeaders() }), onSuccess: invalidate }),
    review: useMutation({ mutationFn: async (data: { id: string; outcome: "accepted" | "rejected"; applyPriority: boolean; note?: string | undefined }) => adminReviewRecommendation({ data, headers: await adminHeaders() }), onSuccess: invalidate }),
    retryAnalysis: useMutation({
      mutationFn: async (id: string) => adminRetryAnalysis({ data: { id }, headers: await adminHeaders() }),
      // The run takes a while: refresh shortly after start so the "running" state and live polling kick in.
      onMutate: () => { setTimeout(invalidate, 1500); },
      onSuccess: invalidate,
      onSettled: () => qc.invalidateQueries({ queryKey: ["agents"] }),
    }),
    clearDemo: useMutation({ mutationFn: async () => adminClearDemo({ headers: await adminHeaders() }), onSuccess: invalidate }),
  };
}

export const agentKeys = { overview: ["agents", "overview"] as const, runs: (id: string) => ["agents", "runs", id] as const };
/** Real per-agent execution stats; refreshes automatically. */
export function useAgentsOverview() {
  const hydrated = useHydratedFlag();
  return useQuery({ queryKey: agentKeys.overview, queryFn: () => getAgentsOverview(), enabled: hydrated, refetchInterval: 15000, refetchOnWindowFocus: true });
}
/** Admin-only execution records for one report. */
export function useReportAgentRuns(reportId: string | null, live: boolean) {
  return useQuery({
    queryKey: agentKeys.runs(reportId ?? ""),
    queryFn: async () => getReportAgentRuns({ data: { reportId: reportId! }, headers: await adminHeaders() }),
    enabled: !!reportId,
    retry: false,
    refetchInterval: live ? 5000 : false,
  });
}
