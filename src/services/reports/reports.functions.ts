import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdmin } from "@/lib/admin-middleware";
import { parseAi, toAdminReport, type AdminReport } from "./mappers";
import { codeSchema, idSchema, newReportSchema, priorityUpdateSchema, reviewSchema, statusUpdateSchema } from "./validation";

// ---------- Public (sanitized) ----------

export const submitReport = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => newReportSchema.parse(d))
  .handler(async ({ data }) => {
    const { enforceRateLimit } = await import("@/lib/server/rate-limit.server");
    await enforceRateLimit("submit", 6, 600);
    const { createReport } = await import("./reports.server");
    return createReport(data);
  });

export const trackReport = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => codeSchema.parse(d))
  .handler(async ({ data }) => {
    const { enforceRateLimit } = await import("@/lib/server/rate-limit.server");
    await enforceRateLimit("track", 30, 600);
    const { trackByCode } = await import("./reports.server");
    return trackByCode(data.code);
  });

/** Public: kick the background analysis of a saved report (idempotent; queued/stuck reports only). */
export const startReportAnalysis = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => codeSchema.parse(d))
  .handler(async ({ data }) => {
    const { enforceRateLimit } = await import("@/lib/server/rate-limit.server");
    await enforceRateLimit("ai-start", 10, 600);
    const { startAnalysisByCode } = await import("./reports.server");
    return startAnalysisByCode(data.code);
  });

export const listPublicReports = createServerFn({ method: "GET" }).handler(async () => {
  const { listPublic } = await import("./reports.server");
  return listPublic();
});

export const getPublicStats = createServerFn({ method: "GET" }).handler(async () => {
  const { publicStats } = await import("./reports.server");
  return publicStats();
});

// ---------- Admin (session + user_roles.admin; RLS applies as the admin) ----------

export const getAdminSession = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    return { isAdmin: data === true, email: typeof context.claims.email === "string" ? context.claims.email : null };
  });

export const listAdminReports = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .handler(async ({ context }): Promise<AdminReport[]> => {
    const { data, error } = await context.supabase
      .from("reports")
      .select("*, report_events(*)")
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) throw new Error("تعذر تحميل البلاغات");
    const rows = data ?? [];
    const paths = rows.map((r) => r.image_path).filter((p): p is string => !!p);
    const urls = new Map<string, string>();
    if (paths.length) {
      const signed = await context.supabase.storage.from("report-images").createSignedUrls(paths, 600);
      for (const s of signed.data ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
    }
    return rows.map((r) => {
      const { report_events, ...row } = r;
      return toAdminReport(row, report_events ?? [], r.image_path ? (urls.get(r.image_path) ?? null) : null);
    });
  });

export const adminUpdateStatus = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: unknown) => statusUpdateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_update_status", {
      _report_id: data.id,
      _status: data.status,
      _note: data.note ?? "تحديث من الإدارة",
    });
    if (error) throw new Error("تعذر تحديث الحالة");
    return { ok: true };
  });

export const adminSetPriority = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: unknown) => priorityUpdateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_set_priority", { _report_id: data.id, _priority: data.priority });
    if (error) throw new Error("تعذر تحديث الأولوية");
    return { ok: true };
  });

/** Human-in-the-loop: the admin accepts or rejects the agents' recommendation. */
export const adminReviewRecommendation = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: unknown) => reviewSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: r, error } = await context.supabase.from("reports").select("ai").eq("id", data.id).single();
    if (error || !r) throw new Error("البلاغ غير موجود");
    const ai = parseAi(r.ai);
    if (ai.state !== "completed") throw new Error("لا توجد توصية مكتملة لمراجعتها");
    let appliedPriority: string | null = null;
    if (data.outcome === "accepted" && data.applyPriority) {
      appliedPriority = ai.decision.recommendedPriority;
      const p = await context.supabase.rpc("admin_set_priority", { _report_id: data.id, _priority: appliedPriority });
      if (p.error) throw new Error("تعذر تطبيق الأولوية");
    }
    const review = { outcome: data.outcome, at: new Date().toISOString(), note: data.note ?? null, appliedPriority };
    const u = await context.supabase.from("reports").update({ ai_review: review }).eq("id", data.id);
    if (u.error) throw new Error("تعذر حفظ المراجعة");
    return review;
  });

/** Admin-only: re-run the four-agent analysis on the same report after a failure (no new report). */
export const adminRetryAnalysis = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: unknown) => idSchema.parse(d))
  .handler(async ({ data }) => {
    const { enforceRateLimit } = await import("@/lib/server/rate-limit.server");
    await enforceRateLimit("ai-retry", 10, 600);
    const { retryReport } = await import("@/services/ai/runner.server");
    const state = await retryReport(data.id);
    if (!state) throw new Error("التحليل قيد التنفيذ بالفعل لهذا البلاغ");
    return { state: state.state, error: state.state === "failed" ? state.error : null };
  });

export const adminDeleteReport = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: unknown) => idSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: r } = await context.supabase.from("reports").select("image_path").eq("id", data.id).maybeSingle();
    const { error } = await context.supabase.from("reports").delete().eq("id", data.id);
    if (error) throw new Error("تعذر حذف البلاغ");
    if (r?.image_path) await context.supabase.storage.from("report-images").remove([r.image_path]);
    return { ok: true };
  });

/** Removes sample rows only (is_demo = true); real reports are never touched. */
export const adminClearDemo = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .handler(async ({ context }) => {
    const { error, count } = await context.supabase.from("reports").delete({ count: "exact" }).eq("is_demo", true);
    if (error) throw new Error("تعذر حذف البيانات التجريبية");
    return { deleted: count ?? 0 };
  });

