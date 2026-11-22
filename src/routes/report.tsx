import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Copy, Crosshair, ImagePlus, Loader2, MapPin, Send, X } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { PageHeader } from "@/components/PageHeader";
import { LocationPicker } from "@/components/map/LazyMaps";
import { AiPendingBadge } from "@/components/reports/Badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useReportByCode, useReportMutations, useStartAnalysis } from "@/hooks/use-reports";
import { CATEGORY_LIST, CATEGORIES } from "@/lib/domain/catalog";
import { CATEGORY_IDS, type CategoryId, type GeoPoint } from "@/lib/domain/types";
import { compressImage } from "@/lib/image";
import { reverseGeocode } from "@/lib/reverse-geocode";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/report")({
  validateSearch: (s: Record<string, unknown>): { category?: CategoryId | undefined } => ({
    category: CATEGORY_IDS.includes(s["category"] as CategoryId) ? (s["category"] as CategoryId) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "أبلغ عن مشكلة | عين المدينة" },
      { name: "description", content: "أرسل بلاغًا عن مشكلة في البنية التحتية مع صورة ووصف وتصنيف وموقع على الخريطة." },
      { property: "og:title", content: "أبلغ عن مشكلة | عين المدينة" },
      { property: "og:description", content: "صورة، وصف، تصنيف وموقع — وبلاغك في طريقه للمعالجة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReportPage,
});

const schema = z.object({
  category: z.enum(CATEGORY_IDS, { errorMap: () => ({ message: "اختر تصنيف المشكلة" }) }),
  description: z.string().trim().min(10, "اكتب وصفًا لا يقل عن 10 أحرف").max(1000, "الوصف طويل جدًا (الحد 1000 حرف)"),
  location: z.object({ lat: z.number(), lng: z.number() }, { required_error: "حدد الموقع على الخريطة" }),
  address: z.string().trim().max(200).optional(),
  reporterName: z.string().trim().max(80).optional(),
  reporterContact: z.string().trim().max(120).optional(),
});

function ReportPage() {
  const search = Route.useSearch();
  const { create } = useReportMutations();
  const [category, setCategory] = useState<CategoryId | undefined>(search.category);
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<string | undefined>();
  const [imageBusy, setImageBusy] = useState(false);
  const [location, setLocation] = useState<GeoPoint | null>(null);
  const [address, setAddress] = useState("");
  // Readable place name from reverse geocoding; never overwrites what the citizen typed.
  const addressTouched = useRef(false);
  const [geo, setGeo] = useState<{ state: "idle" | "loading" | "found" | "missing"; name: string | null }>({ state: "idle", name: null });
  useEffect(() => {
    if (!location) { setGeo({ state: "idle", name: null }); return; }
    const ctrl = new AbortController();
    setGeo({ state: "loading", name: null });
    const t = setTimeout(async () => {
      try {
        const name = await reverseGeocode(location.lat, location.lng, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setGeo({ state: name ? "found" : "missing", name });
        if (name && !addressTouched.current) setAddress(name);
      } catch {
        if (!ctrl.signal.aborted) setGeo({ state: "missing", name: null });
      }
    }, 700);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [location]);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [errors, setErrors] = useState<Partial<Record<"category" | "description" | "location", string>>>({});
  const [locating, setLocating] = useState(false);
  const [submitted, setSubmitted] = useState<{ id: string; code: string; aiState: string } | null>(null)
  const startAnalysis = useStartAnalysis();
  const live = useReportByCode(submitted?.code ?? "");
  const submissionKey = useRef<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("يرجى اختيار ملف صورة");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error("حجم الصورة كبير جدًا (الحد 15 ميغابايت)");
      return;
    }
    setImageBusy(true);
    try {
      setImage(await compressImage(file));
    } catch {
      toast.error("تعذر معالجة الصورة");
    } finally {
      setImageBusy(false);
    }
  }

  function locateMe() {
    if (!navigator.geolocation) {
      toast.error("المتصفح لا يدعم تحديد الموقع");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        toast.error("تعذر الوصول إلى موقعك. اختر الموقع يدويًا على الخريطة.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({
      category,
      description,
      location: location ?? undefined,
      address: address || undefined,
      reporterName: name || undefined,
      reporterContact: contact || undefined,
    });
    if (!parsed.success) {
      const errs: Partial<Record<"category" | "description" | "location", string>> = {};
      for (const issue of parsed.error.issues) errs[String(issue.path[0]) as "category"] ??= issue.message;
      setErrors(errs);
      toast.error("يرجى استكمال الحقول المطلوبة");
      return;
    }
    setErrors({});
    const d = parsed.data;
    try {
      const report = await create.mutateAsync({
        submissionKey: (submissionKey.current ??= crypto.randomUUID()),
        category: d.category,
        description: d.description,
        imageDataUrl: image,
        location: { ...d.location, address: d.address },
        reporterName: d.reporterName,
        reporterContact: d.reporterContact,
      });
      setSubmitted(report);
      if (report.aiState === "queued") startAnalysis(report.code);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر حفظ البلاغ");
    }
  }

  if (submitted) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="panel animate-fade-up p-8 sm:p-10">
          <CheckCircle2 className="mx-auto size-16 text-emerald" />
          <h1 className="mt-4 text-2xl font-extrabold">تم استلام بلاغك</h1>
          <p className="mt-2 text-muted-foreground">احتفظ برمز التتبع لمتابعة حالة البلاغ.</p>
          <div className="mt-6 flex items-center justify-center gap-2">
            <code className="rounded-xl bg-navy-deep px-5 py-3 font-mono text-2xl font-bold tracking-widest text-primary" dir="ltr">
              {submitted.code}
            </code>
            <Button
              variant="ghost"
              size="icon"
              aria-label="نسخ الرمز"
              onClick={() => navigator.clipboard?.writeText(submitted.code).then(() => toast.success("تم نسخ الرمز"))}
            >
              <Copy />
            </Button>
          </div>
          <div className="mt-5 flex justify-center"><AiPendingBadge state={live.data?.aiState ?? submitted.aiState} /></div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild variant="hero" size="lg">
              <Link to="/track" search={{ code: submitted.code }}>تتبع البلاغ</Link>
            </Button>
            <Button variant="glass" size="lg" onClick={() => { submissionKey.current = null; setSubmitted(null); setDescription(""); setImage(undefined); setLocation(null); setAddress(""); addressTouched.current = false; }}>
              بلاغ جديد
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader eyebrow="بلاغ مواطن" title="أبلغ عن مشكلة" description="ساعدنا في رصد المشكلة بدقة: اختر التصنيف، أرفق صورة، صف ما تراه، وحدد الموقع." />
      <form onSubmit={onSubmit} className="mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-[1.2fr_1fr]" noValidate>
        <div className="space-y-6">
          {/* Category */}
          <fieldset className="panel p-5 sm:p-6">
            <legend className="sr-only">التصنيف</legend>
            <p className="mb-4 font-bold">١. تصنيف المشكلة <span className="text-destructive">*</span></p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {CATEGORY_LIST.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  aria-pressed={category === c.id}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-xl border p-3 text-start transition-all",
                    category === c.id ? "border-primary bg-primary/15 shadow-glow" : "border-border bg-surface hover:border-primary/50",
                  )}
                >
                  <c.icon className={cn("size-6", category === c.id ? "text-primary" : "text-muted-foreground")} />
                  <span className="text-sm font-bold">{c.labelAr}</span>
                </button>
              ))}
            </div>
            {errors.category && <p className="mt-2 text-sm text-destructive">{errors.category}</p>}
          </fieldset>

          {/* Description */}
          <div className="panel space-y-3 p-5 sm:p-6">
            <Label htmlFor="desc" className="font-bold">٢. وصف المشكلة <span className="text-destructive">*</span></Label>
            <Textarea
              id="desc"
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              placeholder={category ? `مثال: ${CATEGORIES[category].hintAr}…` : "صف ما تراه بدقة: الحجم، المدة، مدى الخطورة…"}
              className="bg-surface"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span className="text-destructive">{errors.description}</span>
              <span>{description.length}/1000</span>
            </div>
          </div>

          {/* Image */}
          <div className="panel p-5 sm:p-6">
            <p className="mb-3 font-bold">٣. صورة المشكلة <span className="text-xs font-normal text-muted-foreground">(اختياري، يُنصح بها)</span></p>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            {image ? (
              <div className="relative overflow-hidden rounded-xl border border-border">
                <img src={image} alt="معاينة صورة البلاغ" className="max-h-80 w-full object-cover" />
                <Button type="button" size="icon" variant="glass" className="absolute left-3 top-3" aria-label="إزالة الصورة" onClick={() => setImage(undefined)}>
                  <X />
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files?.[0]); }}
                className="flex w-full flex-col items-center gap-3 rounded-xl border-2 border-dashed border-border bg-surface p-8 text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                {imageBusy ? <Loader2 className="size-8 animate-spin" /> : <ImagePlus className="size-8" />}
                <span className="font-semibold">التقط صورة أو اسحبها هنا</span>
                <span className="text-xs">JPG أو PNG — يتم ضغطها تلقائيًا</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-6">
          {/* Location */}
          <div className="panel space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold">٤. الموقع <span className="text-destructive">*</span></p>
              <Button type="button" variant="soft" size="sm" onClick={locateMe} disabled={locating}>
                {locating ? <Loader2 className="animate-spin" /> : <Crosshair />}
                موقعي الحالي
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">اضغط على الخريطة لتحديد موقع المشكلة، ويمكنك سحب الدبوس لتعديله.</p>
            <LocationPicker value={location} onChange={setLocation} />
            {location ? (
              <p className="flex items-center gap-1.5 text-xs text-emerald" dir="ltr">
                <MapPin className="size-3.5" /> {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
              </p>
            ) : (
              errors.location && <p className="text-sm text-destructive">{errors.location}</p>
            )}
            <div className="space-y-2">
              <Label htmlFor="addr">وصف العنوان (اختياري)</Label>
              <Input id="addr" value={address} onChange={(e) => { addressTouched.current = true; setAddress(e.target.value); }} maxLength={200} placeholder="الحي، الشارع، معلم قريب" className="bg-surface" />
              {geo.state === "loading" && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="size-3 animate-spin" /> جارٍ تحديد اسم الموقع…</p>}
              {geo.state === "missing" && <p className="text-xs text-muted-foreground">تعذر معرفة اسم هذا الموقع — يمكنك كتابة العنوان يدويًا.</p>}
              {geo.state === "found" && geo.name && address !== geo.name && (
                <button type="button" className="text-xs text-primary underline-offset-2 hover:underline" onClick={() => { setAddress(geo.name!); addressTouched.current = false; }}>
                  استخدام الاسم المقترح: {geo.name}
                </button>
              )}
              {geo.state === "found" && address === geo.name && <p className="text-xs text-muted-foreground">تم تحديد الاسم تلقائيًا من خريطة OpenStreetMap ويمكنك تعديله.</p>}
            </div>
          </div>

          {/* Reporter */}
          <div className="panel space-y-4 p-5 sm:p-6">
            <p className="font-bold">بيانات التواصل <span className="text-xs font-normal text-muted-foreground">(اختياري)</span></p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">الاسم</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="bg-surface" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact">الهاتف أو البريد</Label>
                <Input id="contact" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={120} dir="ltr" className="bg-surface text-start" />
              </div>
            </div>
          </div>

          <Button type="submit" variant="hero" size="xl" className="w-full" disabled={create.isPending}>
            {create.isPending ? <Loader2 className="animate-spin" /> : <Send />}
            إرسال البلاغ
          </Button>
          <p className="text-center text-xs leading-6 text-muted-foreground">
            يُحفظ البلاغ في قاعدة البيانات عند نجاح الإرسال.
          </p>
        </div>
      </form>
    </div>
  );
}
