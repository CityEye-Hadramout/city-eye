import { Home, MapPinned, Megaphone, SearchCheck, LayoutDashboard, BrainCircuit } from "lucide-react";

export const NAV_ITEMS = [
  { to: "/", label: "الرئيسية", icon: Home },
  { to: "/report", label: "أبلغ عن مشكلة", icon: Megaphone },
  { to: "/map", label: "الخريطة", icon: MapPinned },
  { to: "/track", label: "تتبع بلاغ", icon: SearchCheck },
  { to: "/admin", label: "لوحة الإدارة", icon: LayoutDashboard },
  { to: "/agents", label: "الوكلاء الذكيون", icon: BrainCircuit },
] as const;
