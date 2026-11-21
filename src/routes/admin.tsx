import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BrainCircuit, Loader2, RotateCw, CheckCircle2, ClipboardList, Clock, Flame, Search, ShieldAlert, Trash2 } from "lucide-react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { AnalysisDialog } from "@/components/reports/AnalysisDialog";
import { CategoryChip, DemoTag, PriorityBadge } from "@/components/reports/Badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useReportMutations, useAdminReports, verifyAdmin } from "@/hooks/use-reports";
import { CATEGORIES, CATEGORY_LIST, PRIORITIES, STATUSES } from "@/lib/domain/catalog";
import { PRIORITY_IDS, STATUS_IDS, type Priority, type Report, type ReportStatus } from "@/lib/domain/types";
import { formatDateAr, formatNumberAr } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "لوحة الإدارة | عين المدينة" },
      { name: "description", content: "إحصائيات البلاغات، مستويات الأولوية، وإدارة حالة كل بلاغ." },
      { property: "og:title", content: "لوحة الإدارة | عين المدينة" },
      { property: "og:description", content: "متابعة وإدارة بلاغات البنية التحتية في المدينة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-6)"];

function sortByPriority(a: Report, b: Report) {
  return PRIORITIES[b.priority].rank - PRIORITIES[a.priority].rank || b.createdAt.localeCompare(a.createdAt);
}

function AdminPage() {
  const [allowed, setAllowed] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(true);
  const qc = useQueryClient();
  useEffect(() => {
    let active = true;
    verifyAdmin().then(v => { if (active) setAllowed(v.isAdmin); }).catch(() => {}).finally(() => { if (active) setBusy(false); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === "SIGNED_OUT") { setAllowed(false); qc.removeQueries({ queryKey: ["reports", "admin"] }); }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [qc]);
  async function login(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!(await verifyAdmin()).isAdmin) { await supabase.auth.signOut(); throw new Error("لا تملك صلاحية الإدارة"); }
      setAllowed(true);
    } catch { toast.error("تعذر تسجيل الدخول أو التحقق من صلاحية الإدارة"); } finally { setPassword(""); setBusy(false); }
  }
  if (busy) return <p className="p-10 text-center">جارٍ التحقق…</p>;
  if (!allowed) return <div className="mx-auto max-w-md p-8"><form onSubmit={login} className="panel space-y-4 p-6"><h1 className="text-xl font-bold">تسجيل دخول الإدارة</h1><Input type="email" required placeholder="البريد الإلكتروني" value={email} onChange={e=>setEmail(e.target.value)} /><Input type="password" required placeholder="كلمة المرور" value={password} onChange={e=>setPassword(e.target.value)} /><Button type="submit">دخول</Button></form></div>;
  return <><div className="mx-auto max-w-7xl p-4"><Button variant="outline" onClick={async()=>{ const {error}=await supabase.auth.signOut(); if(error) toast.error("تعذر تسجيل الخروج"); }}>تسجيل الخروج</Button></div><AdminDashboard /></>;
}
function AdminDashboard() {
  const { data: reports = [], isLoading, isError } = useAdminReports();
  const m = useReportMutations();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<ReportStatus | "all">("all");
  const [priority, setPriority] = useState<Priority | "all">("all");
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const analysisReport = reports.find((r) => r.id === analysisId) ?? null;

  const stats = useMemo(() => {
    const open = reports.filter((r) => !["resolved", "rejected"].includes(r.status));
    return {
      total: reports.length,
      open: open.length,
      resolved: reports.filter((r) => r.status === "resolved").length,
      urgent: open.filter((r) => r.priority === "critical" || r.priority === "high").length,
      untriaged: open.filter((r) => r.priority === "unset").length,
      byCategory: CATEGORY_LIST.map((c) => ({ name: c.labelAr, value: reports.filter((r) => r.category === c.id).length })),
      byStatus: STATUS_IDS.map((s) => ({ name: STATUSES[s].labelAr, value: reports.filter((r) => r.status === s).length })).filter((x) => x.value > 0),
      byPriority: PRIORITY_IDS.map((p) => ({ id: p, value: reports.filter((r) => r.priority === p).length })),
    };
  }, [reports]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return reports
      .filter((r) => (status === "all" || r.status === status) && (priority === "all" || r.priority === priority))
      .filter((r) => !term || r.code.toLowerCase().includes(term) || r.description.toLowerCase().includes(term) || (r.location.address ?? "").toLowerCase().includes(term))
      .sort(sortByPriority);
  }, [reports, q, status, priority]);

  const hasDemo = reports.some((r) => r.isDemo);

  return (
    <div>
      <PageHeader
        eyebrow="الإدارة"
        title="لوحة التحكم"
        description="راقب البلاغات، حدّد الأولويات، وحدّث حالات المعالجة."
        actions={
          hasDemo && (
            <Button variant="glass" onClick={() => m.clearDemo.mutate(undefined, { onSuccess: () => toast.success("تم حذف البلاغات التجريبية") })}>
              <Trash2 /> حذف البيانات التجريبية
            </Button>
          )
        }
      />
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" />
          <p className="leading-7">
            {isError ? "تعذر تحميل البيانات أو التحقق من الصلاحيات." : "البيانات من قاعدة البيانات. يتطلب الوصول صلاحية الإدارة."}
            الأولويات هنا يحددها المشرف يدويًا.
          </p>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Kpi icon={ClipboardList} label="إجمالي البلاغات" value={stats.total} tone="text-primary" />
          <Kpi icon={Clock} label="بلاغات مفتوحة" value={stats.open} tone="text-chart-5" />
          <Kpi icon={Flame} label="عاجلة (حرجة/عالية)" value={stats.urgent} tone="text-priority-critical" />
          <Kpi icon={AlertTriangle} label="بانتظار تحديد الأولوية" value={stats.untriaged} tone="text-warning" />
          <Kpi icon={CheckCircle2} label="تم حلها" value={stats.resolved} tone="text-emerald" />
        </div>

        {/* Charts */}
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="panel p-5 lg:col-span-2">
            <h2 className="mb-4 font-bold">البلاغات حسب التصنيف</h2>
            <div className="h-64" dir="ltr">
              <ResponsiveContainer>
                <BarChart data={stats.byCategory} margin={{ left: -20 }}>
                  <XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} interval={0} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "var(--secondary)" }} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, direction: "rtl" }} />
                  <Bar dataKey="value" name="عدد" radius={[8, 8, 0, 0]}>
                    {stats.byCategory.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="panel p-5">
            <h2 className="mb-4 font-bold">توزيع الحالات</h2>
            {stats.byStatus.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">لا توجد بيانات بعد</p>
            ) : (
              <>
                <div className="h-44" dir="ltr">
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie isAnimationActive={false} data={stats.byStatus} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={3} stroke="none">
                        {stats.byStatus.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12 }} itemStyle={{ color: "var(--foreground)" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-1 text-xs">
                  {stats.byStatus.map((s, i) => (
                    <li key={s.name} className="flex items-center gap-1.5">
                      <span className="size-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                      {s.name} ({formatNumberAr(s.value)})
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>

        {/* Priority levels */}
        <div className="panel p-5">
          <h2 className="mb-4 font-bold">مستويات الأولوية</h2>
          <div className="space-y-3">
            {stats.byPriority.map((p) => (
              <div key={p.id} className="flex items-center gap-3">
                <span className="w-24 shrink-0 text-sm">{PRIORITIES[p.id].labelAr}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-secondary">
                  <div className={cn("h-full rounded-full transition-all", PRIORITIES[p.id].dot)} style={{ width: `${stats.total ? (p.value / stats.total) * 100 : 0}%` }} />
                </div>
                <span className="w-8 text-start text-sm font-bold">{formatNumberAr(p.value)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Management */}
        <div className="panel overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center">
            <h2 className="font-bold md:me-auto">إدارة البلاغات</h2>
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالرمز أو الوصف" className="bg-surface ps-9 md:w-64" />
            </div>
            <Select value={status} onValueChange={(v) => setStatus(v as ReportStatus | "all")}>
              <SelectTrigger className="bg-surface md:w-40" aria-label="تصفية بالحالة"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الحالات</SelectItem>
                {STATUS_IDS.map((s) => <SelectItem key={s} value={s}>{STATUSES[s].labelAr}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={priority} onValueChange={(v) => setPriority(v as Priority | "all")}>
              <SelectTrigger className="bg-surface md:w-40" aria-label="تصفية بالأولوية"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الأولويات</SelectItem>
                {PRIORITY_IDS.map((p) => <SelectItem key={p} value={p}>{PRIORITIES[p].labelAr}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <p className="p-10 text-center text-sm text-muted-foreground">جارٍ التحميل…</p>
          ) : rows.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">لا توجد بلاغات مطابقة.</p>
          ) : (
            <ul className="divide-y divide-border">
              {rows.map((r) => (
                <li key={r.id} className="grid gap-4 p-4 lg:grid-cols-[auto_1fr_auto] lg:items-center">
                  {r.imageUrl ? (
                    <img src={r.imageUrl} alt="" className="size-16 rounded-lg object-cover" loading="lazy" />
                  ) : (
                    <span className="hidden size-16 place-items-center rounded-lg bg-navy-deep text-2xl lg:grid">{CATEGORIES[r.category].emoji}</span>
                  )}
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <CategoryChip category={r.category} />
                      <Link to="/track" search={{ code: r.code }} className="font-mono text-xs font-bold text-primary" dir="ltr">{r.code}</Link>
                      {r.isDemo && <DemoTag />}
                      <PriorityBadge priority={r.priority} />
                    </div>
                    <p className="line-clamp-2 text-sm text-muted-foreground">{r.description}</p>
                    <p className="text-xs text-muted-foreground">{r.location.address ? `${r.location.address} · ` : ""}{formatDateAr(r.createdAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select value={r.priority} onValueChange={(v) => m.updatePriority.mutate({ id: r.id, priority: v as Priority }, { onSuccess: () => toast.success("تم تحديث الأولوية") })}>
                      <SelectTrigger className="w-32 bg-surface" aria-label="الأولوية"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {PRIORITY_IDS.map((p) => <SelectItem key={p} value={p}>{PRIORITIES[p].labelAr}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Select value={r.status} onValueChange={(v) => m.updateStatus.mutate({ id: r.id, status: v as ReportStatus, note: "تحديث من الإدارة" }, { onSuccess: () => toast.success("تم تحديث الحالة") })}>
                      <SelectTrigger className="w-36 bg-surface" aria-label="الحالة"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {STATUS_IDS.map((s) => <SelectItem key={s} value={s}>{STATUSES[s].labelAr}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button variant="soft" size="sm" onClick={() => setAnalysisId(r.id)}>
                      <BrainCircuit /> عرض التحليل
                    </Button>
                    {r.ai.state === "failed" && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={m.retryAnalysis.isPending && m.retryAnalysis.variables === r.id}
                        onClick={() =>
                          m.retryAnalysis.mutate(r.id, {
                            onSuccess: (res) => (res.state === "completed" ? toast.success("اكتمل التحليل بنجاح") : toast.error(res.error ?? "تعذر إكمال التحليل")),
                            onError: (e) => toast.error(e instanceof Error ? e.message : "تعذرت إعادة التحليل"),
                          })
                        }
                      >
                        {m.retryAnalysis.isPending && m.retryAnalysis.variables === r.id ? <Loader2 className="animate-spin" /> : <RotateCw />} إعادة التحليل
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="حذف البلاغ"
                      className="text-destructive hover:bg-destructive/15 hover:text-destructive"
                      onClick={() => {
                        if (confirm("حذف هذا البلاغ نهائيًا؟")) m.remove.mutate(r.id, { onSuccess: () => toast.success("تم حذف البلاغ") });
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <AnalysisDialog report={analysisReport} allReports={reports} open={!!analysisReport} onOpenChange={(v) => !v && setAnalysisId(null)} />
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tone }: { icon: typeof Clock; label: string; value: number; tone: string }) {
  return (
    <div className="panel p-5">
      <Icon className={cn("mb-3 size-6", tone)} />
      <p className="text-3xl font-black">{formatNumberAr(value)}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
