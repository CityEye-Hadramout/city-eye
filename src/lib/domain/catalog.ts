import {
  Construction,
  Droplets,
  Trash2,
  Lightbulb,
  CloudRainWind,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { CategoryId, Priority, ReportStatus } from "./types";

export interface CategoryMeta {
  id: CategoryId;
  labelAr: string;
  labelEn: string;
  hintAr: string;
  icon: LucideIcon;
  emoji: string;
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  road_damage: {
    id: "road_damage",
    labelAr: "تلف الطرق",
    labelEn: "Road damage",
    hintAr: "حفر، تشققات، هبوط في الأسفلت",
    icon: Construction,
    emoji: "🚧",
  },
  water_leak: {
    id: "water_leak",
    labelAr: "تسرب المياه",
    labelEn: "Water leak",
    hintAr: "كسر أنابيب، تسرب من الشبكة",
    icon: Droplets,
    emoji: "💧",
  },
  garbage: {
    id: "garbage",
    labelAr: "تراكم النفايات",
    labelEn: "Garbage accumulation",
    hintAr: "نفايات متراكمة، حاويات ممتلئة",
    icon: Trash2,
    emoji: "🗑️",
  },
  streetlight: {
    id: "streetlight",
    labelAr: "أعطال الإنارة",
    labelEn: "Streetlight failure",
    hintAr: "أعمدة مطفأة أو متضررة",
    icon: Lightbulb,
    emoji: "💡",
  },
  flooding: {
    id: "flooding",
    labelAr: "الفيضانات وتجمع المياه",
    labelEn: "Flooding",
    hintAr: "تجمع مياه الأمطار، انسداد التصريف",
    icon: CloudRainWind,
    emoji: "🌊",
  },
  traffic_sign: {
    id: "traffic_sign",
    labelAr: "تلف الإشارات المرورية",
    labelEn: "Damaged traffic signs",
    hintAr: "لوحات مكسورة أو مفقودة",
    icon: TriangleAlert,
    emoji: "⚠️",
  },
};

export const CATEGORY_LIST = Object.values(CATEGORIES);

export const STATUSES: Record<ReportStatus, { labelAr: string; tone: string; step: number }> = {
  submitted: { labelAr: "تم الاستلام", tone: "bg-secondary text-secondary-foreground", step: 0 },
  under_review: { labelAr: "قيد المراجعة", tone: "bg-accent text-accent-foreground", step: 1 },
  verified: { labelAr: "تم التحقق", tone: "bg-primary/20 text-primary", step: 2 },
  in_progress: { labelAr: "قيد المعالجة", tone: "bg-warning/20 text-warning", step: 3 },
  resolved: { labelAr: "تم الحل", tone: "bg-emerald/20 text-emerald", step: 4 },
  rejected: { labelAr: "مرفوض", tone: "bg-destructive/20 text-destructive", step: -1 },
};

/** Ordered steps shown on the tracking timeline. */
export const STATUS_FLOW: ReportStatus[] = [
  "submitted",
  "under_review",
  "verified",
  "in_progress",
  "resolved",
];

export const PRIORITIES: Record<Priority, { labelAr: string; tone: string; dot: string; rank: number }> = {
  critical: { labelAr: "حرجة", tone: "bg-priority-critical/20 text-priority-critical", dot: "bg-priority-critical", rank: 4 },
  high: { labelAr: "عالية", tone: "bg-priority-high/20 text-priority-high", dot: "bg-priority-high", rank: 3 },
  medium: { labelAr: "متوسطة", tone: "bg-priority-medium/20 text-priority-medium", dot: "bg-priority-medium", rank: 2 },
  low: { labelAr: "منخفضة", tone: "bg-priority-low/20 text-priority-low", dot: "bg-priority-low", rank: 1 },
  unset: { labelAr: "غير محددة", tone: "bg-muted text-muted-foreground", dot: "bg-priority-unset", rank: 0 },
};
