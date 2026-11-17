import type { Report } from "@/lib/domain/types";

/**
 * Clearly-labelled SAMPLE citizen reports so the map and dashboard are not empty on first run.
 * They contain no AI results (ai.state = "not_configured"). Admins can remove them in one click.
 */
const DEMO_CODES = ["CE-DEMA2K", "CE-DEMB3L", "CE-DEMC4M", "CE-DEMD5N", "CE-DEME6P", "CE-DEMF7Q"];

export function buildDemoReports(now = Date.now()): Report[] {
  const day = 86_400_000;
  const make = (
    i: number,
    r: Pick<Report, "category" | "description" | "status" | "priority"> & {
      lat: number;
      lng: number;
      address: string;
      daysAgo: number;
    },
  ): Report => {
    const created = new Date(now - r.daysAgo * day).toISOString();
    return {
      id: `demo-${i}`,
      code: DEMO_CODES[i] ?? `CE-DEMX${i}A`,
      category: r.category,
      description: r.description,
      location: { lat: r.lat, lng: r.lng, address: r.address },
      status: r.status,
      priority: r.priority,
      createdAt: created,
      updatedAt: created,
      timeline: [{ status: "submitted", at: created, note: "بلاغ تجريبي" }],
      ai: { state: "not_configured" },
      isDemo: true,
    };
  };
  return [
    make(0, { category: "road_damage", description: "حفرة كبيرة في منتصف الطريق تسبب خطرًا على السيارات.", status: "in_progress", priority: "high", lat: 14.5392, lng: 49.1268, address: "المكلا القديمة - الشارع العام", daysAgo: 6 }),
    make(1, { category: "water_leak", description: "تسرب مستمر للمياه من أنبوب بجانب الرصيف منذ يومين.", status: "verified", priority: "medium", lat: 14.5352, lng: 49.1352, address: "الشرج - قرب الكورنيش", daysAgo: 3 }),
    make(2, { category: "garbage", description: "تراكم النفايات حول الحاوية وانتشار الروائح.", status: "under_review", priority: "medium", lat: 14.5478, lng: 49.1430, address: "الديس", daysAgo: 2 }),
    make(3, { category: "streetlight", description: "ثلاثة أعمدة إنارة مطفأة على امتداد الشارع.", status: "submitted", priority: "unset", lat: 14.5226, lng: 49.0978, address: "فوّه - الكورنيش", daysAgo: 1 }),
    make(4, { category: "flooding", description: "تجمع مياه الأمطار وانسداد فتحة التصريف.", status: "resolved", priority: "critical", lat: 14.5502, lng: 49.1560, address: "خلف", daysAgo: 12 }),
    make(5, { category: "traffic_sign", description: "لوحة أولوية المرور مكسورة وملقاة على الأرض.", status: "submitted", priority: "low", lat: 14.5300, lng: 49.1150, address: "شارع الستين - التقاطع", daysAgo: 0 }),
  ];
}
