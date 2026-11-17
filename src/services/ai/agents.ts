import { Eye, ShieldCheck, Route as RouteIcon, Radar, type LucideIcon } from "lucide-react";
import type { AgentId } from "./types";

export interface AgentDefinition {
  id: AgentId;
  order: number;
  nameAr: string;
  nameEn: string;
  icon: LucideIcon;
  roleAr: string;
  inputsAr: string[];
  outputsAr: string[];
  capabilityAr: string;
}

/** Descriptive definitions of the planned agents (design, not runtime output). */
export const AGENTS: AgentDefinition[] = [
  {
    id: "vision",
    order: 1,
    nameAr: "وكيل الرؤية والتحليل",
    nameEn: "Vision & Analysis Agent",
    icon: Eye,
    roleAr: "يقرأ صورة البلاغ ووصفه لتحديد نوع المشكلة ومؤشرات شدتها.",
    inputsAr: ["صورة البلاغ", "الوصف النصي", "التصنيف المختار"],
    outputsAr: ["التصنيف المكتشف", "تقدير الشدة", "درجة الثقة", "الملاحظات البصرية"],
    capabilityAr: "نموذج متعدد الوسائط (صورة + نص)",
  },
  {
    id: "verification",
    order: 2,
    nameAr: "وكيل التحقق",
    nameEn: "Verification Agent",
    icon: ShieldCheck,
    roleAr: "يتأكد من اتساق الصورة مع الوصف والموقع ويكشف البلاغات المكررة.",
    inputsAr: ["مخرجات وكيل الرؤية", "البلاغات القريبة جغرافيًا"],
    outputsAr: ["حالة الاتساق", "البلاغ المكرر إن وجد", "ملاحظات التحقق"],
    capabilityAr: "استدلال نصي + مقارنة مكانية",
  },
  {
    id: "decision",
    order: 3,
    nameAr: "وكيل القرار والتخطيط",
    nameEn: "Decision & Planning Agent",
    icon: RouteIcon,
    roleAr: "يقترح الأولوية والجهة المختصة وخطة التدخل لمراجعة المشرف.",
    inputsAr: ["نتائج التحقق", "تقدير الشدة", "سياق المنطقة"],
    outputsAr: ["الأولوية المقترحة", "الجهة المختصة", "خطوات المعالجة"],
    capabilityAr: "تخطيط واستدلال مع إشراف بشري",
  },
  {
    id: "monitoring",
    order: 4,
    nameAr: "وكيل المتابعة",
    nameEn: "Monitoring Agent",
    icon: Radar,
    roleAr: "يتابع البلاغات المفتوحة ويُنبّه عند التأخر أو تكرار المشكلة في المنطقة نفسها.",
    inputsAr: ["حالة البلاغات", "المدد الزمنية", "البلاغات الجديدة"],
    outputsAr: ["تنبيهات التصعيد", "مؤشرات المناطق الساخنة"],
    capabilityAr: "مهام مجدولة + قواعد تصعيد",
  },
];
