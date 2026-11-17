import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CircleDashed, Database, FileInput, KeyRound, PlugZap, UserCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useReports } from "@/hooks/use-reports";
import { formatNumberAr } from "@/lib/format";
import { AGENTS } from "@/services/ai/agents";
import { getAgentProvider } from "@/services/ai/provider";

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
  const provider = getAgentProvider();
  const { data: reports = [] } = useReports();
  const awaiting = reports.filter((r) => r.ai.state === "not_configured").length;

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
            <span className="relative grid size-12 shrink-0 place-items-center rounded-full bg-muted">
              <CircleDashed className="size-6 text-muted-foreground" />
            </span>
            <div>
              <p className="font-bold">حالة النظام: {provider.configured ? "متصل" : "غير مُفعّل — بانتظار ربط نموذج الذكاء الاصطناعي"}</p>
              <p className="mt-1 text-sm leading-7 text-muted-foreground">
                لا يعمل أي وكيل حاليًا، ولا تُولَّد أي نتائج تحليل. البلاغات تُستقبل وتُدار يدويًا من لوحة الإدارة إلى حين الربط.
              </p>
            </div>
          </div>
          <div className="panel p-5">
            <p className="text-xs text-muted-foreground">بلاغات بانتظار التحليل</p>
            <p className="mt-1 text-4xl font-black text-primary">{formatNumberAr(awaiting)}</p>
            <p className="mt-1 text-xs text-muted-foreground">ستُعالج تلقائيًا بعد تفعيل الوكلاء</p>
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
          {AGENTS.map((a) => (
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
                <span className="shrink-0 rounded-full border border-dashed border-muted-foreground/50 px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                  غير مُفعّل
                </span>
              </div>
              <p className="leading-7 text-muted-foreground">{a.roleAr}</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <IoList icon={FileInput} title="المدخلات" items={a.inputsAr} />
                <IoList icon={ArrowLeft} title="المخرجات المتوقعة" items={a.outputsAr} />
              </div>
              <p className="mt-5 rounded-lg bg-surface px-3 py-2 text-xs text-muted-foreground">
                القدرة المطلوبة: <span className="font-semibold text-foreground">{a.capabilityAr}</span>
              </p>
            </article>
          ))}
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

// src/services/ai/provider.ts — currently returns { configured: false }`}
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
