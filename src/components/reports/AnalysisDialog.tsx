import { useState } from "react";
import { CheckCircle2, Clock, Loader2, MapPin, RotateCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useReportAgentRuns, useReportMutations } from "@/hooks/use-reports";
import { CATEGORIES, PRIORITIES } from "@/lib/domain/catalog";
import type { CategoryId } from "@/lib/domain/types";
import { formatDateAr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AGENTS } from "@/services/ai/agents";
import type { AdminReport } from "@/services/reports/mappers";
import { AiPendingBadge, PriorityBadge } from "./Badges";

const IMAGE_ASSESSMENT: Record<string, string> = {
  clear: "صورة واضحة",
  unclear: "صورة غير واضحة",
  not_provided: "لا توجد صورة — تحليل نصي فقط",
  unrelated: "الصورة لا تتعلق بمشكلة بنية تحتية",
};
const RECOMMENDATION: Record<string, string> = {
  accept: "قبول البلاغ",
  needs_review: "يحتاج مراجعة بشرية",
  likely_duplicate: "مكرر على الأرجح",
  suspected_invalid: "يُشتبه بعدم صحته",
};
const RUN_STATE: Record<string, { label: string; tone: string }> = {
  running: { label: "قيد التشغيل", tone: "text-warning" },
  completed: { label: "مكتمل", tone: "text-emerald" },
  failed: { label: "فشل", tone: "text-destructive" },
  skipped: { label: "تم تجاوزه", tone: "text-muted-foreground" },
};
const agentName = (id: string) => AGENTS.find((a) => a.id === id)?.nameAr ?? id;
const pct = (n: number) => `${Math.round(n * 100)}%`;

function Section({ title, badge, children }: { title: string; badge?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-bold">{title}</h3>
        {badge && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{badge}</span>}
      </div>
      <div className="space-y-2 text-sm">{children}</div>
    </section>
  );
}
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-semibold">{children}</span>
    </div>
  );
}
function List({ items }: { items: string[] }) {
  if (!items.length) return <p className="text-muted-foreground">لا يوجد</p>;
  return (
    <ul className="list-inside list-disc space-y-1 marker:text-primary">
      {items.map((i, idx) => <li key={idx}>{i}</li>)}
    </ul>
  );
}

export function AnalysisDialog({
  report,
  allReports,
  open,
  onOpenChange,
}: {
  report: AdminReport | null;
  allReports: AdminReport[];
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const ai = report?.ai;
  const live = ai?.state === "queued" || ai?.state === "running";
  const runs = useReportAgentRuns(open && report ? report.id : null, live);
  const { review, retryAnalysis } = useReportMutations();
  const [applyPriority, setApplyPriority] = useState(true);
  const [note, setNote] = useState("");

  if (!report || !ai) return null;
  const codeOf = (id: string | null) => (id ? (allReports.find((r) => r.id === id)?.code ?? id.slice(0, 8)) : null);

  function submitReview(outcome: "accepted" | "rejected") {
    review.mutate(
      { id: report!.id, outcome, applyPriority: outcome === "accepted" && applyPriority, note: note.trim() || undefined },
      {
        onSuccess: () => {
          toast.success(outcome === "accepted" ? "تم اعتماد التوصية" : "تم رفض التوصية");
          setNote("");
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "تعذر حفظ المراجعة"),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="z-[1300] max-h-[88vh] max-w-3xl overflow-y-auto border-border bg-background text-start">
        <DialogHeader className="text-start sm:text-start">
          <DialogTitle className="flex flex-wrap items-center gap-2">
            تحليل الوكلاء — <span dir="ltr" className="font-mono text-primary">{report.code}</span>
          </DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-2">
            {CATEGORIES[report.category].labelAr} · <AiPendingBadge state={ai.state} />
            <span className="flex w-full items-center gap-1 text-xs"><MapPin className="size-3" />{report.location.address || <span dir="ltr">{report.location.lat.toFixed(5)}, {report.location.lng.toFixed(5)}</span>}</span>
          </DialogDescription>
        </DialogHeader>

        {ai.state === "completed" ? (
          <div className="space-y-4">
            <Section title="١. وكيل الرؤية والتحليل" badge={ai.model}>
              {report.imageUrl && <img src={report.imageUrl} alt="صورة البلاغ" className="max-h-48 rounded-lg object-cover" />}
              <Row label="تقييم الصورة">{IMAGE_ASSESSMENT[ai.vision.imageAssessment] ?? ai.vision.imageAssessment}</Row>
              <Row label="التصنيف المكتشف">
                {ai.vision.detectedCategory === "unclear" ? "غير واضح" : CATEGORIES[ai.vision.detectedCategory as CategoryId].labelAr}
                {ai.vision.matchesReportedCategory ? " (يطابق اختيار المواطن)" : " (لا يطابق اختيار المواطن)"}
              </Row>
              <Row label="الشدة"><PriorityBadge priority={ai.vision.severity} /></Row>
              <Row label="درجة الثقة (تقدير النموذج)">{pct(ai.vision.confidence)}</Row>
              <p className="leading-7">{ai.vision.summary}</p>
              <p className="text-xs font-bold text-primary">الملاحظات</p>
              <List items={ai.vision.visualFindings} />
            </Section>

            <Section title="٢. وكيل التحقق" badge={ai.model}>
              <Row label="الاتساق">{ai.verification.consistent ? "متسق" : "غير متسق"} ({pct(ai.verification.consistencyScore)})</Row>
              <Row label="التوصية">{RECOMMENDATION[ai.verification.recommendation] ?? ai.verification.recommendation}</Row>
              <Row label="بلاغ مكرر محتمل">
                {ai.verification.possibleDuplicateId ? (
                  <span dir="ltr" className="font-mono">{codeOf(ai.verification.possibleDuplicateId)}</span>
                ) : (
                  "لا يوجد"
                )}
              </Row>
              {ai.verification.duplicateReason && <p className="text-muted-foreground">{ai.verification.duplicateReason}</p>}
              <p className="text-xs font-bold text-primary">التناقضات</p>
              <List items={ai.verification.issues} />
              <p className="leading-7">{ai.verification.notes}</p>
            </Section>

            <Section title="٣. وكيل القرار والتخطيط" badge={ai.model}>
              <Row label="الأولوية المقترحة"><PriorityBadge priority={ai.decision.recommendedPriority} /></Row>
              <Row label="الجهة المختصة المقترحة">{ai.decision.department}</Row>
              <Row label="مهلة الاستجابة المقترحة">{ai.decision.responseWindowDays} يوم</Row>
              <p className="text-xs font-bold text-primary">خطة المعالجة</p>
              <ol className="list-inside list-decimal space-y-1 marker:text-primary">
                {ai.decision.actions.map((a, i) => <li key={i}>{a}</li>)}
              </ol>
              <p className="leading-7 text-muted-foreground">{ai.decision.rationale}</p>
            </Section>

            <Section title="٤. وكيل المتابعة" badge="قواعد حتمية">
              <Row label="موعد المتابعة">{formatDateAr(ai.monitoring.followUpDueAt)}</Row>
              <Row label="مهلة المتابعة">{ai.monitoring.responseWindowDays} يوم</Row>
              <Row label="بلاغات مفتوحة مشابهة قريبة">{ai.monitoring.nearbyOpenSameCategory}</Row>
              <Row label="مشكلة متكررة">{ai.monitoring.recurring ? "نعم" : "لا"}</Row>
              <p className="leading-7">{ai.monitoring.note}</p>
            </Section>

            {/* Human decision */}
            <section className="rounded-xl border border-primary/40 bg-primary/5 p-4">
              <h3 className="mb-2 font-bold">قرار المشرف</h3>
              {report.review && (
                <p className="mb-3 text-sm">
                  آخر مراجعة: <b>{report.review.outcome === "accepted" ? "تم الاعتماد" : "تم الرفض"}</b> · {formatDateAr(report.review.at)}
                  {report.review.appliedPriority && <> · طُبّقت الأولوية: {PRIORITIES[report.review.appliedPriority].labelAr}</>}
                  {report.review.note && <> · {report.review.note}</>}
                </p>
              )}
              <p className="mb-3 text-xs text-muted-foreground">التوصيات استشارية؛ الأولوية والحالة النهائية لا تتغير إلا بقرارك.</p>
              <label className="mb-3 flex items-center gap-2 text-sm">
                <Checkbox checked={applyPriority} onCheckedChange={(v) => setApplyPriority(v === true)} />
                تطبيق الأولوية المقترحة ({PRIORITIES[ai.decision.recommendedPriority].labelAr}) عند الاعتماد
              </label>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="ملاحظة (اختياري)" className="mb-3 bg-surface" />
              <div className="flex flex-wrap gap-2">
                <Button variant="hero" disabled={review.isPending} onClick={() => submitReview("accepted")}>
                  {review.isPending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} اعتماد التوصية
                </Button>
                <Button variant="outline" disabled={review.isPending} onClick={() => submitReview("rejected")}>
                  <XCircle /> رفض التوصية
                </Button>
              </div>
            </section>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-surface p-4 text-sm leading-7">
            {ai.state === "failed" && (
              <>
                <p className="text-destructive">تعذر التحليل في مرحلة «{agentName(ai.stage ?? "")}»: {ai.error}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  disabled={retryAnalysis.isPending}
                  onClick={() =>
                    retryAnalysis.mutate(report.id, {
                      onSuccess: (res) => (res.state === "completed" ? toast.success("اكتمل التحليل بنجاح") : toast.error(res.error ?? "تعذر إكمال التحليل")),
                      onError: (e) => toast.error(e instanceof Error ? e.message : "تعذرت إعادة التحليل"),
                    })
                  }
                >
                  {retryAnalysis.isPending ? <Loader2 className="animate-spin" /> : <RotateCw />} إعادة التحليل
                </Button>
              </>
            )}
            {ai.state === "queued" && <p>البلاغ في قائمة الانتظار ولم يبدأ التحليل بعد.</p>}
            {ai.state === "running" && <p className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" /> جارٍ التحليل — المرحلة الحالية: {agentName(ai.stage)}</p>}
            {ai.state === "not_configured" && <p>لم يُحلَّل هذا البلاغ لأن مزود الذكاء الاصطناعي لم يكن مهيأً عند إرساله.</p>}
            {ai.state === "skipped" && <p>بلاغ تجريبي — لا يُرسل إلى الوكلاء ولا توجد له نتائج تحليل.</p>}
          </div>
        )}

        {/* Execution evidence */}
        <section className="rounded-xl border border-border p-4">
          <h3 className="mb-3 font-bold">سجل التنفيذ</h3>
          {runs.isLoading ? (
            <p className="text-sm text-muted-foreground">جارٍ التحميل…</p>
          ) : runs.isError ? (
            <p className="text-sm text-destructive">تعذر تحميل سجل التنفيذ.</p>
          ) : !runs.data?.length ? (
            <p className="text-sm text-muted-foreground">لا توجد سجلات تشغيل لهذا البلاغ.</p>
          ) : (
            <ol className="space-y-2 text-sm">
              {runs.data.map((r) => {
                const st = RUN_STATE[r.state] ?? { label: r.state, tone: "" };
                const ms = r.finishedAt ? new Date(r.finishedAt).getTime() - new Date(r.startedAt).getTime() : null;
                return (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-surface px-3 py-2">
                    <span className="font-semibold">{agentName(r.agent)}</span>
                    <span className={cn("font-bold", st.tone)}>{st.label}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="size-3" />{formatDateAr(r.startedAt)}</span>
                    {ms !== null && <span className="text-xs text-muted-foreground" dir="ltr">{(ms / 1000).toFixed(1)}s</span>}
                    {r.model && <span className="text-xs text-muted-foreground" dir="ltr">{r.model}</span>}
                    <span className="text-xs text-muted-foreground">({r.trigger === "auto" ? "تلقائي" : r.trigger === "admin" ? "بطلب المشرف" : "مجدول"})</span>
                    {r.error && <span className="w-full text-xs text-destructive">{r.error}</span>}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
