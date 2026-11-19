import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Filter, MapPin } from "lucide-react";
import { ReportsMap } from "@/components/map/LazyMaps";
import { CategoryChip, DemoTag, PriorityBadge, StatusBadge } from "@/components/reports/Badges";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useReports } from "@/hooks/use-reports";
import { CATEGORY_LIST, PRIORITIES, STATUSES } from "@/lib/domain/catalog";
import { PRIORITY_IDS, STATUS_IDS, type CategoryId, type Priority, type ReportStatus } from "@/lib/domain/types";
import { formatDateAr } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "خريطة البلاغات | عين المدينة" },
      { name: "description", content: "خريطة تفاعلية تعرض بلاغات البنية التحتية في المدينة حسب التصنيف والحالة والأولوية." },
      { property: "og:title", content: "خريطة البلاغات | عين المدينة" },
      { property: "og:description", content: "استكشف المشكلات المُبلّغ عنها في مدينتك على خريطة تفاعلية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MapPage,
});

function MapPage() {
  const { data: reports = [], isLoading, isError } = useReports();
  const [cats, setCats] = useState<CategoryId[]>([]);
  const [status, setStatus] = useState<ReportStatus | "all">("all");
  const [priority, setPriority] = useState<Priority | "all">("all");
  const [selected, setSelected] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      reports.filter(
        (r) =>
          (cats.length === 0 || cats.includes(r.category)) &&
          (status === "all" || r.status === status) &&
          (priority === "all" || r.priority === priority),
      ),
    [reports, cats, status, priority],
  );

  const toggleCat = (id: CategoryId) => setCats((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  return (
    <div className="flex flex-col lg:h-[calc(100vh-4rem)] lg:flex-row">
      <aside className="order-2 flex flex-col border-border bg-surface lg:order-1 lg:w-[400px] lg:border-l">
        <div className="space-y-4 border-b border-border p-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-extrabold">خريطة البلاغات</h1>
            <span className="text-sm text-muted-foreground">{filtered.length} بلاغ</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_LIST.map((c) => (
              <button
                key={c.id}
                onClick={() => toggleCat(c.id)}
                aria-pressed={cats.includes(c.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                  cats.includes(c.id) ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                <c.icon className="size-3.5" />
                {c.labelAr}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Select value={status} onValueChange={(v) => setStatus(v as ReportStatus | "all")}>
              <SelectTrigger className="bg-background" aria-label="الحالة"><SelectValue /></SelectTrigger>
              <SelectContent className="z-[1300]">
                <SelectItem value="all">كل الحالات</SelectItem>
                {STATUS_IDS.map((s) => <SelectItem key={s} value={s}>{STATUSES[s].labelAr}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={priority} onValueChange={(v) => setPriority(v as Priority | "all")}>
              <SelectTrigger className="bg-background" aria-label="الأولوية"><SelectValue /></SelectTrigger>
              <SelectContent className="z-[1300]">
                <SelectItem value="all">كل الأولويات</SelectItem>
                {PRIORITY_IDS.map((p) => <SelectItem key={p} value={p}>{PRIORITIES[p].labelAr}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {(cats.length > 0 || status !== "all" || priority !== "all") && (
            <Button variant="ghost" size="sm" onClick={() => { setCats([]); setStatus("all"); setPriority("all"); }}>
              <Filter /> مسح الفلاتر
            </Button>
          )}
        </div>
        <ul className="max-h-[60vh] flex-1 divide-y divide-border overflow-y-auto lg:max-h-none">
          {isLoading && <li className="p-6 text-center text-sm text-muted-foreground">جارٍ التحميل…</li>}
          {isError && <li className="p-6 text-destructive">تعذر تحميل البلاغات من قاعدة البيانات.</li>}
          {!isError && !isLoading && filtered.length === 0 && (
            <li className="p-8 text-center text-sm text-muted-foreground">
              لا توجد بلاغات مطابقة. <Link to="/report" className="font-bold text-primary">أضف بلاغًا</Link>
            </li>
          )}
          {filtered.map((r) => (
            <li key={r.id}>
              <button
                onClick={() => setSelected(r.id)}
                className={cn("w-full space-y-2 p-4 text-start transition-colors hover:bg-secondary/50", selected === r.id && "bg-primary/10")}
              >
                <div className="flex items-center justify-between gap-2">
                  <CategoryChip category={r.category} />
                  {r.isDemo && <DemoTag />}
                </div>
                
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={r.status} />
                  <PriorityBadge priority={r.priority} />
                  <span className="ms-auto flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="size-3" /> {formatDateAr(r.createdAt)}
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <div className="relative order-1 h-[55vh] flex-1 lg:order-2 lg:h-auto">
        <ReportsMap reports={filtered} selectedId={selected} onSelect={setSelected} className="h-full w-full" />
        <div className="pointer-events-none absolute bottom-4 right-4 z-[500] hidden rounded-xl glass p-3 text-xs sm:block">
          <p className="mb-2 font-bold">لون الدبوس = الأولوية</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1">
            {(["critical", "high", "medium", "low"] as const).map((p) => (
              <span key={p} className="flex items-center gap-1.5">
                <span className={cn("size-2.5 rounded-full", PRIORITIES[p].dot)} /> {PRIORITIES[p].labelAr}
              </span>
            ))}
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary" /> غير محددة</span>
          </div>
        </div>
      </div>
    </div>
  );
}
