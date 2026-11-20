import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, CircleDashed, Database, FileInput, KeyRound, Loader2, PlugZap, UserCheck, Users, XCircle } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";

import { useAgentsOverview } from "@/hooks/use-reports";
import { formatDateAr, formatNumberAr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AGENTS } from "@/services/ai/agents";
import type { AgentDisplayState } from "@/services/ai/agent-stats";

const STATE_BADGE: Record<AgentDisplayState, { label: string; tone: string }> = {
  untested: { label: "لم يُشغَّل بعد", tone: "border-dashed border-muted-foreground/50 text-muted-foreground" },
  running: { label: "قيد التشغيل", tone: "border-warning/50 bg-warning/10 text-warning" },
  completed: { label: "آخر تشغيل ناجح", tone: "border-emerald/50 bg-emerald/10 text-emerald" },
  failed: { label: "آخر تشغيل فشل", tone: "border-destructive/50 bg-destructive/10 text-destructive" },
  skipped: { label: "آخر تشغيل متجاوز", tone: "border-border text-muted-foreground" },
};


export const Route = createFileRoute("/agents")({
  head: () => ({
    meta: [
      { title: "الوكلاء الذكيون | عين المدينة" },
      { name: "description", content: "سير العمل والتعاون بين وكلاء الرؤية والتحقق والقرار والمتابعة في نظام عين المدينة." },
      { property: "og:title", content: "الوكلاء الذكيون | عين المدينة" },
      { property: "og:description", content: "بنية متعددة الوكلاء جاهزة للربط مع نموذج ذكاء اصطناعي متعدد الوسائط." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AgentsPage,
});

const CHECKLIST = [
  { icon: PlugZap, title: "ربط نموذج متعدد الوسائط", text: "تنفيذ واجهات الوكلاء في طبقة الخدمات واستدعاء النموذج من الخادم." },
  { icon: KeyRound, title: "حفظ مفاتيح الوصول بأمان", text: "تُخزَّن المفاتيح في أسرار الخادم ولا تصل إلى المتصفح." },
  { icon: Database, title: "ربط قاعدة البيانات", text: "استبدال التخزين المحلي بمحوّل قاعدة البيانات دون تعديل الصفحات." },
  { icon: UserCheck, title: "الإشراف البشري", text: "اقتراحات الوكلاء تُعرض للمشرف للموافقة قبل اعتمادها." },
];

function AgentsPage() {
  const { data: ov, isLoading, isError, dataUpdatedAt } = useAgentsOverview();
  const anySuccess = !!ov?.agents.some((a) => a.completed > 0);
  const statusTitle = isLoading
    ? "جارٍ تحميل حالة النظام…"
    : isError || !ov
      ? "تعذر تحميل حالة النظام"
      : !ov.configured
        ? "مزود الذكاء الاصطناعي غير مهيأ على الخادم"
        : anySuccess
          ? `متصل — تم التحقق من تشغيل فعلي (${ov.provider})`
          : `مهيأ (${ov.provider}) — لم يُسجَّل تشغيل ناجح بعد`;

  return (
    <div>
      <PageHeader
        eyebrow="Multi-Agent AI"
        title="لوحة الوكلاء الذكيين"
        description="أربعة وكلاء متخصصين يتعاونون لتحويل بلاغ المواطن إلى قرار قابل للتنفيذ. هذه الصفحة تعرض التصميم وسير العمل وحالة الربط الفعلية."
      />
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
        {/* System status */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="panel flex items-center gap-4 p-5 md:col-span-2">
            <span className={cn("relative grid size-12 shrink-0 place-items-center rounded-full", anySuccess && ov?.configured ? "bg-emerald/15" : "bg-muted")}>
              {isLoading ? <Loader2 className="size-6 animate-spin text-muted-foreground" /> : anySuccess && ov?.configured ? <CheckCircle2 className="size-6 text-emerald" /> : <CircleDashed className="size-6 text-muted-foreground" />}
            </span>
            <div>
              <p className="font-bold">حالة النظام: {statusTitle}</p>
              <p className="mt-1 text-sm leading-7 text-muted-foreground">
                {ov
                  ? `بلاغات حقيقية مُحلَّلة: ${formatNumberAr(ov.analyzed)} · تعذر تحليلها: ${formatNumberAr(ov.failedReports)}${ov.model ? ` · النموذج: ${ov.model}` : ""}`
                  : "تُحسب الحالة من سجل التشغيل الفعلي في قاعدة البيانات."}
              </p>
              {dataUpdatedAt > 0 && <p className="mt-1 text-xs text-muted-foreground">آخر تحديث: {formatDateAr(new Date(dataUpdatedAt).toISOString())} · يتحدث تلقائيًا</p>}
            </div>
          </div>
          <div className="panel p-5">
            <p className="text-xs text-muted-foreground">بلاغات بانتظار التحليل</p>
            <p className="mt-1 text-4xl font-black text-primary">{ov ? formatNumberAr(ov.queued) : "—"}</p>
            <p className="mt-1 text-xs text-muted-foreground">{ov ? `قيد التحليل الآن: ${formatNumberAr(ov.analyzing)}` : "جارٍ التحميل…"}</p>
          </div>
        </div>

        {/* Workflow */}
        <section className="panel relative overflow-hidden p-6 sm:p-8">
          <div className="absolute inset-0 bg-city-grid opacity-50" />
          <div className="relative">
            <h2 className="mb-8 text-xl font-extrabold">سير العمل والتعاون</h2>
            <div className="flex flex-col items-stretch gap-3 lg:flex-row lg:items-center">
              <FlowNode icon={Users} title="بلاغ المواطن" sub="صورة · وصف · موقع" accent />
              {AGENTS.map((a) => (
                <div key={a.id} className="contents">
                  <FlowLink />
                  <FlowNode icon={a.icon} title={a.nameAr} sub={`المرحلة ${formatNumberAr(a.order)}`} />
                </div>
              ))}
              <FlowLink />
              <FlowNode icon={UserCheck} title="قرار المشرف" sub="اعتماد ومعالجة" accent />
            </div>
            <p className="mt-6 text-sm leading-7 text-muted-foreground">
              يمرر كل وكيل مخرجاته للوكيل التالي في سياق مشترك. يعمل وكيل المتابعة بشكل دوري على البلاغات المفتوحة ويعيد تصعيد المتأخر منها
              إلى وكيل القرار، فتتشكل حلقة تغذية راجعة.
            </p>
          </div>
        </section>

        {/* Agent cards */}
        <section className="grid gap-5 md:grid-cols-2">
          {AGENTS.map((a) => {
            const st = ov?.agents.find((x) => x.agent === a.id);
            const badge = st ? STATE_BADGE[st.lastState] : null;
            return (
            <article key={a.id} className="panel p-6">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-12 place-items-center rounded-xl bg-primary/15 text-primary">
                    <a.icon className="size-6" />
                  </span>
                  <div>
                    <h3 className="font-extrabold">{a.nameAr}</h3>
                    <p className="text-xs text-muted-foreground" dir="ltr">{a.nameEn}</p>
                  </div>
                </div>
                <span className={cn("shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold", badge?.tone ?? "border-dashed border-muted-foreground/50 text-muted-foreground")}>
                  {badge?.label ?? (isError ? "تعذر التحميل" : "…")}
                </span>
              </div>
              <p className="leading-7 text-muted-foreground">{a.roleAr}</p>
              {st && (
                <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-surface p-2"><CheckCircle2 className="mx-auto mb-1 size-4 text-emerald" /><b className="text-base">{formatNumberAr(st.completed)}</b><p className="text-muted-foreground">ناجح</p></div>
                  <div className="rounded-lg bg-surface p-2"><XCircle className="mx-auto mb-1 size-4 text-destructive" /><b className="text-base">{formatNumberAr(st.failed)}</b><p className="text-muted-foreground">فشل</p></div>
                  <div className="rounded-lg bg-surface p-2"><Loader2 className={cn("mx-auto mb-1 size-4 text-warning", st.running > 0 && "animate-spin")} /><b className="text-base">{formatNumberAr(st.running)}</b><p className="text-muted-foreground">قيد التشغيل</p></div>
                  <p className="col-span-3 text-muted-foreground">
                    {st.lastRunAt ? `آخر تشغيل: ${formatDateAr(st.lastRunAt)}` : "لا توجد سجلات تشغيل بعد"}
                    {st.avgDurationMs !== null && <> · متوسط المدة <span dir="ltr">{(st.avgDurationMs / 1000).toFixed(1)}s</span></>}
                  </p>
                </div>
              )}
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <IoList icon={FileInput} title="المدخلات" items={a.inputsAr} />
                <IoList icon={ArrowLeft} title="المخرجات المتوقعة" items={a.outputsAr} />
              </div>
              <p className="mt-5 rounded-lg bg-surface px-3 py-2 text-xs text-muted-foreground">
                القدرة المطلوبة: <span className="font-semibold text-foreground">{a.capabilityAr}</span>
              </p>
            </article>
            );
          })}
        </section>

        {/* Integration */}
        <section className="panel p-6 sm:p-8">
          <h2 className="mb-6 text-xl font-extrabold">خطوات التفعيل</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CHECKLIST.map((c) => (
              <div key={c.title} className="rounded-xl border border-border bg-surface p-4">
                <c.icon className="mb-3 size-6 text-emerald" />
                <p className="font-bold">{c.title}</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{c.text}</p>
              </div>
            ))}
          </div>
          <pre dir="ltr" className="mt-6 overflow-x-auto rounded-xl bg-navy-deep p-4 text-start font-mono text-xs leading-6 text-muted-foreground">
{`// src/services/ai/types.ts — contract each agent implements
interface VisionAgent       { analyze(ctx): Promise<VisionResult> }
interface VerificationAgent { verify(ctx, vision): Promise<VerificationResult> }
interface DecisionAgent     { plan(ctx, vision, verification): Promise<DecisionResult> }
interface MonitoringAgent   { check(ctx): Promise<MonitoringResult> }

// src/services/ai/gateway.server.ts — Gemini, server-only (key in hosting secrets)`}
          </pre>
          <div className="mt-6">
            <Button asChild variant="soft">
              <Link to="/admin">الانتقال إلى لوحة الإدارة <ArrowLeft /></Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

function FlowNode({ icon: Icon, title, sub, accent }: { icon: typeof Users; title: string; sub: string; accent?: boolean }) {
  return (
    <div className={`flex flex-1 items-center gap-3 rounded-xl border p-3 lg:flex-col lg:text-center ${accent ? "border-emerald/50 bg-emerald/10" : "border-border bg-surface"}`}>
      <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${accent ? "bg-emerald/20 text-emerald" : "bg-primary/15 text-primary"}`}>
        <Icon className="size-5" />
      </span>
      <div>
        <p className="text-sm font-bold leading-5">{title}</p>
        <p className="text-[11px] text-muted-foreground">{sub}</p>
      </div>
    </div>
  );
}

function FlowLink() {
  return (
    <div className="flex justify-center lg:block">
      <span className="block h-5 w-0.5 bg-primary/40 lg:hidden" />
      <span className="hidden h-0.5 w-6 animate-flow flow-line opacity-70 lg:block" />
    </div>
  );
}

function IoList({ icon: Icon, title, items }: { icon: typeof Users; title: string; items: string[] }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-primary"><Icon className="size-3.5" />{title}</p>
      <ul className="space-y-1 text-sm">
        {items.map((i) => (
          <li key={i} className="flex items-center gap-2"><span className="size-1 rounded-full bg-emerald" />{i}</li>
        ))}
      </ul>
    </div>
  );
}
