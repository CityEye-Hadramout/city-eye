import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { NewReportInput, Priority, ReportStatus } from "@/lib/domain/types";
import { getReportRepository } from "@/services/reports";

/** Reports live in browser storage for now, so queries only run after hydration. */
function useHydratedFlag() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

export const reportKeys = {
  all: ["reports"] as const,
  byCode: (code: string) => ["reports", "code", code] as const,
};

export function useReports() {
  const hydrated = useHydratedFlag();
  return useQuery({
    queryKey: reportKeys.all,
    queryFn: () => getReportRepository().list(),
    enabled: hydrated,
  });
}

export function useReportByCode(code: string) {
  const hydrated = useHydratedFlag();
  return useQuery({
    queryKey: reportKeys.byCode(code),
    queryFn: () => getReportRepository().getByCode(code),
    enabled: hydrated && code.length > 0,
  });
}

export function useReportMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: reportKeys.all });
  const repo = getReportRepository();
  return {
    create: useMutation({ mutationFn: (input: NewReportInput) => repo.create(input), onSuccess: invalidate }),
    updateStatus: useMutation({
      mutationFn: (v: { id: string; status: ReportStatus; note?: string }) => repo.updateStatus(v.id, v.status, v.note),
      onSuccess: invalidate,
    }),
    updatePriority: useMutation({
      mutationFn: (v: { id: string; priority: Priority }) => repo.updatePriority(v.id, v.priority),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (id: string) => repo.remove(id), onSuccess: invalidate }),
    clearDemo: useMutation({ mutationFn: () => repo.clearDemo(), onSuccess: invalidate }),
  };
}
