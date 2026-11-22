// Server-only: executes and persists the multi-agent pipeline and the city-wide monitoring sweep.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import type { AgentId, MonitoringSweepOutput } from "@/lib/domain/ai-schemas";
import { distanceMeters } from "@/lib/domain/geo";
import type { AiAnalysisState, CategoryId, Priority, ReportStatus } from "@/lib/domain/types";
import { parseAi, type ReportRow } from "@/services/reports/mappers";
import { createGatewayAgentProvider, monitoringSweepAi } from "./agents.server";
import { AI_MODEL, AiGatewayError, createGatewaySession, isAiConfigured } from "./gateway.server";
import { DUPLICATE_RADIUS_M, findHotspots, findOverdue, registerFollowUp, SLA_DAYS, ageDays, isOpen, effectivePriority, type MonitoredReport } from "./monitoring-rules";
import { runAgentPipeline } from "./pipeline";
import type { AgentContext, NearbyReport } from "./types";
import { STALE_MS, staleNext } from "./stale-policy";

type Trigger = "auto" | "admin" | "schedule";
const RULES_MODEL = "rules:monitoring-v1";
const asJson = (v: unknown) => v as Json;

function toMonitored(r: Pick<ReportRow, "id" | "category" | "status" | "priority" | "created_at" | "lat" | "lng" | "address" | "ai">): MonitoredReport {
  return {
    id: r.id,
    category: r.category as CategoryId,
    status: r.status as ReportStatus,
    priority: r.priority as Priority,
    createdAt: r.created_at ?? new Date().toISOString(),
    location: { lat: r.lat, lng: r.lng, address: r.address },
    ai: parseAi(r.ai),
  };
}

async function loadNearby(r: ReportRow) {
  const d = 0.006; // ~650 m bounding box, then exact distance filter
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const { data } = await supabaseAdmin
    .from("reports")
    .select("id, category, status, priority, created_at, lat, lng, address, ai, description")
    .eq("is_demo", false)
    .neq("id", r.id)
    .gte("created_at", since)
    .gte("lat", r.lat - d).lte("lat", r.lat + d)
    .gte("lng", r.lng - d).lte("lng", r.lng + d)
    .limit(50);
  const rows = (data ?? [])
    .map((o) => ({ o, dist: distanceMeters({ lat: r.lat, lng: r.lng }, { lat: o.lat, lng: o.lng }) }))
    .filter((x) => x.dist <= DUPLICATE_RADIUS_M)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 10);
  const nearby: NearbyReport[] = rows.map(({ o, dist }) => ({
    id: o.id,
    category: o.category as CategoryId,
    status: o.status,
    distanceM: dist,
    createdAt: o.created_at ?? "",
    description: o.description,
  }));
  return { nearby, monitored: rows.map(({ o }) => toMonitored(o)) };
}

async function loadImageDataUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabaseAdmin.storage.from("report-images").download(path);
  if (error || !data) return null;
  const buf = new Uint8Array(await data.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return `data:${data.type || "image/jpeg"};base64,${btoa(bin)}`;
}

function buildContext(r: ReportRow, imageDataUrl: string | null, nearby: NearbyReport[]): AgentContext {
  return {
    // Only what the agents need — never reporter name/contact.
    report: {
      id: r.id,
      category: r.category as CategoryId,
      description: r.description,
      location: { lat: r.lat, lng: r.lng, address: r.address ?? undefined },
      createdAt: r.created_at ?? "",
      status: r.status as ReportStatus,
      priority: r.priority as Priority,
    },
    imageDataUrl,
    nearby,
  };
}

function runHooks(reportId: string, pipelineId: string, trigger: Trigger, aiBase: () => Record<string, unknown>, modelOf?: () => string) {
  const runIds = new Map<AgentId, string>();
  const usedModels = new Set<string>();
  const startedAt = new Map<AgentId, number>();
  return {
    async onAgentStart(agent: AgentId, input: unknown) {
      startedAt.set(agent, Date.now());
      const { data } = await supabaseAdmin
        .from("agent_runs")
        .insert({ report_id: reportId, pipeline_id: pipelineId, agent, state: "running", trigger, model: agent === "monitoring" ? RULES_MODEL : AI_MODEL, input: asJson(input) })
        .select("id")
        .single();
      if (data) runIds.set(agent, data.id);
      const base = aiBase();
      const live = base["state"] === "running";
      // Heartbeat for stuck-job detection; only the run that owns the report (same pipelineId) may write.
      let u = supabaseAdmin.from("reports").update({ ai: asJson({ ...base, stage: agent, ...(live ? { heartbeatAt: new Date().toISOString() } : {}) }) }).eq("id", reportId);
      if (live) u = u.eq("ai->>pipelineId", pipelineId);
      await u;
    },
    async onAgentDone(agent: AgentId, output: unknown) {
      const id = runIds.get(agent);
      // Record the model that actually answered (primary or fallback after a temporary failure).
      const model = agent === "monitoring" || !modelOf ? undefined : modelOf();
      if (model) usedModels.add(model);
      if (id) await supabaseAdmin.from("agent_runs").update({ state: "completed", output: asJson(output), finished_at: new Date().toISOString(), ...(model ? { model } : {}) }).eq("id", id);
    },
    usedModels: () => [...usedModels],
    async onAgentFail(agent: AgentId, error: string) {
      const id = runIds.get(agent);
      if (id) await supabaseAdmin.from("agent_runs").update({ state: "failed", error: error.slice(0, 500), finished_at: new Date().toISOString() }).eq("id", id);
    },
  };
}

/** Atomically moves a queued report to running; returns null if another worker owns it. */
async function claim(reportId: string, pipelineId: string) {
  const { data: cur } = await supabaseAdmin.from("reports").select("ai").eq("id", reportId).maybeSingle();
  const prev = cur ? parseAi(cur.ai) : null;
  const attempts = (prev?.state === "queued" ? (prev.attempts ?? 0) : 0) + 1;
  const running = { state: "running", startedAt: new Date().toISOString(), stage: "vision", pipelineId, attempts };
  const { data } = await supabaseAdmin
    .from("reports")
    .update({ ai: asJson(running) })
    .eq("id", reportId)
    .eq("is_demo", false)
    .eq("ai->>state", "queued")
    .select("*")
    .maybeSingle();
  return data ? { row: data, running } : null;
}

export async function runReportPipeline(reportId: string, trigger: Trigger): Promise<AiAnalysisState | null> {
  if (!isAiConfigured()) return { state: "not_configured" };
  const pipelineId = crypto.randomUUID();
  const claimed = await claim(reportId, pipelineId);
  if (!claimed) return null;
  const r = claimed.row;
  const [{ nearby, monitored }, imageDataUrl] = await Promise.all([loadNearby(r), loadImageDataUrl(r.image_path)]);
  const session = createGatewaySession();
  const provider = createGatewayAgentProvider(session, monitored);
  const hooks = runHooks(r.id, pipelineId, trigger, () => claimed.running, () => session.lastModel);
  let state = await runAgentPipeline(provider, buildContext(r, imageDataUrl, nearby), pipelineId, hooks);
  if (state.state === "completed" && hooks.usedModels().length) state = { ...state, model: hooks.usedModels().join(" + ") };
  // A run that was superseded (recovered as stuck and restarted) must not overwrite the newer one.
  await supabaseAdmin.from("reports").update({ ai: asJson(state) }).eq("id", r.id).eq("ai->>pipelineId", pipelineId);
  return state;
}

/**
 * Prevents stuck jobs: a run that stopped reporting (closed tab, worker eviction) is put back in the
 * queue until MAX_ATTEMPTS, then marked failed so an admin can use "إعادة التحليل".
 */
export async function recoverStale(reportId?: string) {
  const cutoff = Date.now() - STALE_MS;
  let q = supabaseAdmin.from("reports").select("id, ai").eq("ai->>state", "running").limit(50);
  if (reportId) q = q.eq("id", reportId);
  const { data } = await q;
  for (const r of data ?? []) {
    const ai = parseAi(r.ai);
    const next = staleNext(ai, Date.now());
    if (!next || ai.state !== "running") continue;
    await supabaseAdmin.from("reports").update({ ai: asJson(next) }).eq("id", r.id).eq("ai->>state", "running").eq("ai->>pipelineId", ai.pipelineId);
  }
  await supabaseAdmin
    .from("agent_runs")
    .update({ state: "failed", error: "interrupted", finished_at: new Date().toISOString() })
    .eq("state", "running")
    .lt("started_at", new Date(cutoff).toISOString());
}

/** Background start for one citizen report: recovers it if stuck, then runs the pipeline once if queued. */
export async function startQueuedReport(reportId: string) {
  await recoverStale(reportId);
  return runReportPipeline(reportId, "auto");
}

/** Admin retry: re-queue a non-running report and execute the full pipeline again. */
export async function retryReport(reportId: string) {
  const { data } = await supabaseAdmin.from("reports").select("ai, is_demo").eq("id", reportId).single();
  if (!data || data.is_demo) throw new Error("لا يمكن تحليل البلاغات التجريبية");
  const ai = parseAi(data.ai);
  if (ai.state === "running" && !staleNext(ai, Date.now())) throw new Error("التحليل قيد التنفيذ حاليًا");
  if (ai.state === "completed") throw new Error("اكتمل تحليل هذا البلاغ بالفعل");
  // Re-queue the same report row (no new report is created); the atomic claim prevents parallel runs.
  await supabaseAdmin.from("reports").update({ ai: asJson({ state: "queued", queuedAt: new Date().toISOString() }) }).eq("id", reportId).neq("ai->>state", "running");
  return runReportPipeline(reportId, "admin");
}

/** Feedback loop: Monitoring findings → Decision re-evaluation (admin-triggered, only when warranted). */
export async function reconsiderDecision(reportId: string) {
  const { data: r } = await supabaseAdmin.from("reports").select("*").eq("id", reportId).single();
  if (!r) throw new Error("البلاغ غير موجود");
  const ai = parseAi(r.ai);
  if (ai.state !== "completed") throw new Error("يلزم اكتمال التحليل أولًا");
  const self = toMonitored(r);
  const { nearby, monitored } = await loadNearby(r);
  const p = effectivePriority(self);
  const age = ageDays(self.createdAt, Date.now());
  const overdue = isOpen(self.status) && age > SLA_DAYS[p];
  const follow = registerFollowUp(self, p, SLA_DAYS[p], monitored, Date.now());
  if (!overdue && !follow.recurring) throw new Error("لا توجد مؤشرات تأخر أو تكرار تستدعي إعادة التقييم");
  const feedback = `${overdue ? `البلاغ متأخر: عمره ${age.toFixed(1)} يوم ومهلة الأولوية ${SLA_DAYS[p]} يوم. ` : ""}${follow.note} الحالة الحالية: ${r.status}.`;

  const pipelineId = crypto.randomUUID();
  const session = createGatewaySession();
  const provider = createGatewayAgentProvider(session, monitored);
  const ctx = { ...buildContext(r, null, nearby), monitoringFeedback: feedback };
  const hooks = runHooks(r.id, pipelineId, "admin", () => ({ ...ai }), () => session.lastModel);
  try {
    await hooks.onAgentStart("decision", { vision: ai.vision, verification: ai.verification, monitoringFeedback: feedback });
    const decision = await provider.decision!.plan(ctx, ai.vision, ai.verification);
    await hooks.onAgentDone("decision", decision);
    await hooks.onAgentStart("monitoring", { decision });
    const monitoring = await provider.monitoring!.check(ctx, decision);
    await hooks.onAgentDone("monitoring", monitoring);
    const next = { ...ai, decision, monitoring, at: new Date().toISOString(), pipelineId };
    await supabaseAdmin.from("reports").update({ ai: asJson(next), ai_review: null }).eq("id", r.id);
    return next;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await hooks.onAgentFail("decision", msg);
    await supabaseAdmin.from("reports").update({ ai: asJson(ai) }).eq("id", r.id);
    throw new Error(`تعذر إعادة التقييم: ${msg}`);
  }
}

/** Bounded batch of queued reports; stops on credit/auth errors (circuit breaker). */
export async function processQueued(limit: number, trigger: Trigger) {
  await recoverStale();
  if (!isAiConfigured()) return { processed: 0, stoppedReason: "not_configured" };
  const { data } = await supabaseAdmin
    .from("reports")
    .select("id")
    .eq("is_demo", false)
    .eq("ai->>state", "queued")
    .order("created_at", { ascending: true })
    .limit(limit);
  let processed = 0;
  for (const { id } of data ?? []) {
    const st = await runReportPipeline(id, trigger);
    if (st) processed++;
    if (st?.state === "failed" && /\[(401|402|403)\]/.test(st.error)) return { processed, stoppedReason: st.error };
  }
  return { processed, stoppedReason: null };
}

/** City-wide Monitoring agent run: deterministic rules + model reasoning when there is something to assess. */
export async function runMonitoringSweep(trigger: Trigger): Promise<MonitoringSweepOutput | null> {
  const recent = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const { data: busy } = await supabaseAdmin
    .from("agent_runs")
    .select("id")
    .eq("agent", "monitoring")
    .is("report_id", null)
    .eq("state", "running")
    .gte("started_at", recent)
    .limit(1);
  if (busy?.length) return null; // single-flight

  const { data: run } = await supabaseAdmin
    .from("agent_runs")
    .insert({ agent: "monitoring", state: "running", trigger, model: RULES_MODEL, input: asJson({ scope: "city" }) })
    .select("id")
    .single();
  try {
    const { data, error } = await supabaseAdmin
      .from("reports")
      .select("id, category, status, priority, created_at, lat, lng, address, ai")
      .eq("is_demo", false)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error("تعذر قراءة البلاغات");
    const reports = (data ?? []).map(toMonitored);
    const now = Date.now();
    const overdue = findOverdue(reports, now);
    const hotspots = findHotspots(reports);
    const open = reports.filter((r) => isOpen(r.status)).length;
    const output: MonitoringSweepOutput = {
      stats: { open, overdue: overdue.length, analyzed: reports.filter((r) => r.ai.state === "completed").length, hotspots: hotspots.length },
      overdue: overdue.slice(0, 50),
      hotspots,
      ai: null,
      aiNote: null,
    };
    let model = RULES_MODEL;
    if (overdue.length === 0 && hotspots.length === 0) {
      output.aiNote = "لا توجد بلاغات متأخرة أو مناطق متكررة؛ لم يلزم استدعاء النموذج (قواعد فقط).";
    } else if (!isAiConfigured()) {
      output.aiNote = "نموذج الذكاء الاصطناعي غير مهيأ؛ النتائج من القواعد فقط.";
    } else {
      try {
        output.ai = await monitoringSweepAi(overdue, hotspots, open);
        model = `${RULES_MODEL}+${AI_MODEL}`;
      } catch (e) {
        output.aiNote = `تعذر استدعاء النموذج: ${e instanceof AiGatewayError ? e.message : String(e)}`.slice(0, 400);
      }
    }
    if (run) await supabaseAdmin.from("agent_runs").update({ state: "completed", output: asJson(output), model, finished_at: new Date().toISOString() }).eq("id", run.id);
    return output;
  } catch (e) {
    if (run) await supabaseAdmin.from("agent_runs").update({ state: "failed", error: String(e).slice(0, 500), finished_at: new Date().toISOString() }).eq("id", run.id);
    throw e;
  }
}
