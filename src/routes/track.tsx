import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Check, Loader2, MapPin, Search, XCircle } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { AiPendingBadge, CategoryChip, DemoTag, PriorityBadge, StatusBadge } from "@/components/reports/Badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useReportByCode, useStartAnalysis } from "@/hooks/use-reports";
import { STATUS_FLOW, STATUSES } from "@/lib/domain/catalog";
import { normalizeTrackingCode } from "@/lib/domain/code";
import { formatDateAr } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/track")({
  validateSearch: (s: Record<string, unknown>): { code?: string | undefined } => ({
    code: typeof s["code"] === "string" && s["code"] ? normalizeTrackingCode(s["code"]) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "تتبع بلاغ | عين المدينة" },
      { name: "description", content: "أدخل رمز التتبع لمعرفة حالة بلاغك ومراحل معالجته." },
      { property: "og:title", content: "تتبع بلاغ | عين المدينة" },
      { property: "og:description", content: "تابع بلاغك من الاستلام حتى الحل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TrackPage,
});

function TrackPage() {
  const { code = "" } = Route.useSearch();
  const navigate = useNavigate({ from: "/track" });
  const [input, setInput] = useState(code);
  useEffect(() => setInput(code), [code]);
  const { data: report, isFetching, isFetched, isError } = useReportByCode(code);
  // Resume analysis that was waiting or interrupted (e.g. the citizen closed the page after submitting).
  const startAnalysis = useStartAnalysis();
  const kicked = useRef<string | null>(null);
  useEffect(() => {
    if (!report || kicked.current === report.code) return;
    if (report.aiState === "queued" || report.aiState === "running") {
      kicked.current = report.code;
      startAnalysis(report.code);
    }
  }, [report, startAnalysis]);

  return (
    <div>
      <PageHeader eyebrow="المتابعة" title="تتبع بلاغ" description="أدخل رمز التتبع الذي حصلت عليه عند إرسال البلاغ." />
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const c = normalizeTrackingCode(input);
            navigate({ search: { code: c || undefined } });
          }}
          className="panel flex flex-col gap-3 p-4 sm:flex-row"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="CE-XXXXXX"
            dir="ltr"
            aria-label="رمز التتبع"
            className="h-12 bg-surface text-center font-mono text-lg tracking-widest"
          />
          <Button type="submit" variant="hero" size="xl" className="h-12">
            <Search /> بحث
          </Button>
        </form>

        {code && isFetching && (
          <div className="flex justify-center py-10 text-muted-foreground"><Loader2 className="animate-spin" /></div>
        )}

        {code && isError && <p className="text-destructive">تعذر تحميل البلاغ. تحقق من الاتصال وأعد المحاولة.</p>}
        {code && !isError && isFetched && !isFetching && !report && (
          <div className="panel p-8 text-center">
            <XCircle className="mx-auto size-12 text-destructive" />
            <p className="mt-3 font-bold">لم يتم العثور على بلاغ بالرمز <span dir="ltr" className="font-mono">{code}</span></p>
            <p className="mt-1 text-sm text-muted-foreground">تأكد من رمز التتبع الذي حصلت عليه عند الإرسال.</p>
          </div>
        )}

        {!code && (
          <p className="text-center text-sm text-muted-foreground">
            جرّب أحد البلاغات التجريبية:{" "}
            <Link to="/track" search={{ code: "CE-DEMA2K" }} className="font-mono font-bold text-primary" dir="ltr">CE-DEMA2K</Link>
          </p>
        )}

        {report && (
          <div className="grid animate-fade-up gap-6 md:grid-cols-[1fr_1.1fr]">
            <div className="panel overflow-hidden">
              {report.imageUrl ? (
                <img src={report.imageUrl} alt="صورة البلاغ" className="h-56 w-full object-cover" />
              ) : (
                <div className="grid h-40 place-items-center bg-navy-deep bg-city-grid text-sm text-muted-foreground">لا توجد صورة مرفقة</div>
              )}
              <div className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-2">
                  <CategoryChip category={report.category} />
                  {report.isDemo && <DemoTag />}
                </div>
                <p className="leading-7">{report.description}</p>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status={report.status} />
                  <PriorityBadge priority={report.priority} />
                </div>
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="size-4" /> {report.location.address || `${report.location.lat.toFixed(4)}, ${report.location.lng.toFixed(4)}`}
                </p>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <p className="mb-2 text-xs font-bold text-muted-foreground">تحليل الوكلاء الذكيين</p>
                  <AiPendingBadge state={report.aiState} />
                </div>
                <p className="text-xs text-muted-foreground">رمز التتبع: <span dir="ltr" className="font-mono font-bold text-primary">{report.code}</span></p>
              </div>
            </div>

            <div className="panel p-6">
              <h2 className="mb-6 font-bold">مراحل المعالجة</h2>
              {report.status === "rejected" && (
                <div className="mb-6 rounded-xl bg-destructive/15 p-4 text-sm text-destructive">تم رفض هذا البلاغ من قبل الإدارة.</div>
              )}
              <ol className="relative space-y-6 border-s-2 border-border ps-6">
                {STATUS_FLOW.map((s) => {
                  const done = report.status !== "rejected" && STATUSES[report.status].step >= STATUSES[s].step;
                  const current = report.status === s;
                  const entry = [...report.timeline].reverse().find((t) => t.status === s);
                  return (
                    <li key={s} className="relative">
                      <span
                        className={cn(
                          "absolute -start-[33px] grid size-6 place-items-center rounded-full border-2",
                          done ? "border-emerald bg-emerald text-emerald-foreground" : "border-border bg-background",
                          current && "shadow-glow",
                        )}
                      >
                        {done && <Check className="size-3.5" />}
                      </span>
                      <p className={cn("font-bold", !done && "text-muted-foreground")}>{STATUSES[s].labelAr}</p>
                      {entry && <p className="text-xs text-muted-foreground">{formatDateAr(entry.at)}{entry.note ? ` — ${entry.note}` : ""}</p>}
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
