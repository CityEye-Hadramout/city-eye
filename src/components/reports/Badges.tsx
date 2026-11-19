import { CATEGORIES, PRIORITIES, STATUSES } from "@/lib/domain/catalog";
import type { CategoryId, Priority, ReportStatus } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

export function StatusBadge({ status, className }: { status: ReportStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold", STATUSES[status].tone, className)}>
      {STATUSES[status].labelAr}
    </span>
  );
}

export function PriorityBadge({ priority, className }: { priority: Priority; className?: string }) {
  const p = PRIORITIES[priority];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold", p.tone, className)}>
      <span className={cn("size-1.5 rounded-full", p.dot)} />
      {p.labelAr}
    </span>
  );
}

export function CategoryChip({ category, className }: { category: CategoryId; className?: string }) {
  const c = CATEGORIES[category];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-semibold", className)}>
      <span className="grid size-7 place-items-center rounded-lg bg-primary/15 text-primary">
        <c.icon className="size-4" />
      </span>
      {c.labelAr}
    </span>
  );
}

export function DemoTag() {
  return <span className="rounded-md border border-warning/40 px-1.5 py-0.5 text-[10px] font-bold text-warning">تجريبي</span>;
}

export function AiPendingBadge({ className, state = "not_configured" }: { className?: string; state?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-dashed border-muted-foreground/50 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground", className)}>
      <span className="size-1.5 rounded-full bg-muted-foreground" />
      {({ not_configured: "الذكاء الاصطناعي غير مهيأ", queued: "بانتظار التحليل", running: "جارٍ التحليل", completed: "اكتمل التحليل", failed: "تعذر التحليل", skipped: "تم تجاوز التحليل" } as Record<string,string>)[state] ?? "حالة التحليل غير معروفة"}
    </span>
  );
}
