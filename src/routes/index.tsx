import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Camera, MapPinned, BrainCircuit, SearchCheck, Building2, Sparkles } from "lucide-react";
import heroCity from "@/assets/hero-city.jpg";
import { Button } from "@/components/ui/button";
import { APP_CONFIG } from "@/config/app";
import { CATEGORY_LIST } from "@/lib/domain/catalog";
import { AGENTS } from "@/services/ai/agents";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "عين المدينة | City Eye — نرصد اليوم، لنحمي مدينتنا غدًا" },
      { name: "description", content: "منصة ذكية يبلّغ فيها المواطنون عن مشكلات البنية التحتية — الطرق، المياه، النفايات، الإنارة، الفيضانات والإشارات — قبل تفاقمها." },
      { property: "og:title", content: "عين المدينة | City Eye" },
      { property: "og:description", content: "بلّغ عن مشكلات البنية التحتية في مدينتك وتابع معالجتها عبر نظام متعدد الوكلاء." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const STEPS = [
  { icon: Camera, title: "التقط وبلّغ", text: "صورة ووصف وتصنيف وموقع على الخريطة — في أقل من دقيقة." },
  { icon: BrainCircuit, title: "تحليل متعدد الوكلاء", text: "أربعة وكلاء يتعاونون لتحليل البلاغ والتحقق منه وتخطيط الاستجابة (عند الربط)." },
  { icon: Building2, title: "قرار ومعالجة", text: "تحدد الإدارة الأولوية وتوجّه الفرق المختصة وتحدّث الحالة." },
  { icon: SearchCheck, title: "تتبّع بشفافية", text: "رمز تتبع خاص لكل بلاغ يعرض مراحل المعالجة لحظة بلحظة." },
];

function Index() {
  return (
    <div>
      {/* Hero */}
      <section className="relative isolate min-h-[88vh] overflow-hidden">
        <img src={heroCity} alt="مدينة ذكية ليلًا تتصل شوارعها بخطوط بيانات" width={1920} height={1088} className="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-hero" />
        <div className="absolute inset-0 -z-10 bg-city-grid opacity-60" />
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-32 bg-gradient-to-b from-transparent via-primary/10 to-transparent animate-scan" />

        <div className="mx-auto flex min-h-[88vh] max-w-7xl flex-col justify-center px-4 py-20 sm:px-6">
          <div className="max-w-3xl space-y-7">
            <span className="inline-flex animate-fade-up items-center gap-2 rounded-full glass px-4 py-1.5 text-sm font-semibold text-primary">
              <Sparkles className="size-4" />
              منصة مدن ذكية بنظام متعدد الوكلاء
            </span>
            <h1 className="animate-fade-up text-5xl font-black leading-[1.15] [animation-delay:80ms] sm:text-6xl lg:text-7xl">
              عين المدينة
              <span className="block text-gradient-signal">{APP_CONFIG.sloganAr}</span>
            </h1>
            <p className="max-w-2xl animate-fade-up text-lg leading-8 text-muted-foreground [animation-delay:160ms]">
              بلّغ عن الحفر وتسربات المياه وتراكم النفايات وأعطال الإنارة والفيضانات والإشارات التالفة قبل أن تتفاقم.
              كل بلاغ يصل إلى من يستطيع إصلاحه، ويمكنك تتبعه حتى الحل.
            </p>
            <div className="flex animate-fade-up flex-wrap gap-3 [animation-delay:240ms]">
              <Button asChild variant="hero" size="xl">
                <Link to="/report">
                  أبلغ عن مشكلة
                  <ArrowLeft />
                </Link>
              </Button>
              <Button asChild variant="glass" size="xl">
                <Link to="/map">
                  <MapPinned />
                  استكشف الخريطة
                </Link>
              </Button>
            </div>
          </div>

          {/* Radar badge */}
          <div className="pointer-events-none absolute bottom-16 left-10 hidden animate-float lg:block">
            <div className="relative grid size-40 place-items-center rounded-full glass">
              <span className="absolute inset-6 rounded-full border border-primary/50 animate-pulse-ring" />
              <span className="absolute inset-10 rounded-full border border-emerald/50 animate-pulse-ring [animation-delay:1.2s]" />
              <div className="text-center">
                <p className="text-xs text-muted-foreground">نطاق الرصد</p>
                <p className="text-lg font-extrabold text-primary">{APP_CONFIG.city.nameAr}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="mb-10 max-w-2xl space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">ماذا نرصد</p>
          <h2 className="text-3xl font-extrabold sm:text-4xl">ست فئات تغطي أهم مشكلات البنية التحتية</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORY_LIST.map((c, i) => (
            <Link
              key={c.id}
              to="/report"
              search={{ category: c.id }}
              className="group panel relative overflow-hidden p-6 transition-all hover:-translate-y-1 hover:shadow-glow"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="absolute -left-8 -top-8 size-28 rounded-full bg-primary/10 blur-2xl transition-opacity group-hover:opacity-100" />
              <span className="mb-4 grid size-12 place-items-center rounded-xl bg-primary/15 text-primary transition-colors group-hover:bg-gradient-signal group-hover:text-primary-foreground">
                <c.icon className="size-6" />
              </span>
              <h3 className="text-lg font-bold">{c.labelAr}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{c.hintAr}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border bg-surface bg-city-grid">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <div className="mb-12 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">كيف تعمل المنصة</p>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">من البلاغ إلى الحل في أربع خطوات</h2>
          </div>
          <ol className="grid gap-6 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative panel p-6">
                <span className="absolute left-5 top-5 text-4xl font-black text-primary/15">0{i + 1}</span>
                <s.icon className="mb-4 size-8 text-emerald" />
                <h3 className="font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Agents teaser */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="space-y-5">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">Multi-Agent AI</p>
            <h2 className="text-3xl font-extrabold sm:text-4xl">أربعة وكلاء، فريق واحد</h2>
            <p className="leading-8 text-muted-foreground">
              صُممت المنصة كنظام متعدد الوكلاء: كل وكيل يتولى مهمة محددة ويمرر نتائجه للتالي، مع بقاء القرار النهائي
              بيد الإنسان. البنية جاهزة للربط بنموذج ذكاء اصطناعي متعدد الوسائط، ولا تُعرض أي نتائج تحليل قبل الربط الفعلي.
            </p>
            <Button asChild variant="soft" size="lg">
              <Link to="/agents">
                اطّلع على سير عمل الوكلاء
                <ArrowLeft />
              </Link>
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {AGENTS.map((a) => (
              <div key={a.id} className="panel p-5">
                <a.icon className="mb-3 size-7 text-primary" />
                <p className="font-bold">{a.nameAr}</p>
                <p className="text-xs text-muted-foreground" dir="ltr">{a.nameEn}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-signal p-10 text-primary-foreground sm:p-14">
          <div className="absolute inset-0 bg-city-grid opacity-30" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-3xl font-black">لاحظت مشكلة في حيّك؟</h2>
              <p className="mt-2 text-lg opacity-80">بلاغك اليوم قد يمنع حادثًا غدًا.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="xl" className="bg-navy-deep text-foreground hover:bg-navy-deep/90">
                <Link to="/report">ابدأ البلاغ</Link>
              </Button>
              <Button asChild size="xl" variant="ghost" className="hover:bg-navy-deep/10">
                <Link to="/track">تتبع بلاغًا</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
