import { generateTrackingCode, normalizeTrackingCode } from "@/lib/domain/code";
import type { NewReportInput, Priority, Report, ReportStatus } from "@/lib/domain/types";
import type { ReportRepository } from "./repository";
import { buildDemoReports } from "./demo-data";

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const STORAGE_KEY = "city-eye:reports:v1";
const SEEDED_KEY = "city-eye:seeded:v1";

function memoryStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

/** Browser-local adapter (localStorage). Used until a Supabase project is connected. */
export class LocalReportRepository implements ReportRepository {
  readonly kind = "local" as const;
  private store: KeyValueStore;

  constructor(store?: KeyValueStore, private options: { seedDemo?: boolean } = { seedDemo: true }) {
    this.store = store ?? (typeof window !== "undefined" ? window.localStorage : memoryStore());
  }

  private read(): Report[] {
    if (this.options.seedDemo && !this.store.getItem(SEEDED_KEY)) {
      this.store.setItem(SEEDED_KEY, "1");
      this.write(buildDemoReports());
    }
    try {
      return JSON.parse(this.store.getItem(STORAGE_KEY) ?? "[]") as Report[];
    } catch {
      return [];
    }
  }

  private write(reports: Report[]) {
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify(reports));
    } catch {
      throw new Error("مساحة التخزين المحلية ممتلئة. جرّب صورة أصغر أو احذف بلاغات قديمة.");
    }
  }

  private patch(id: string, fn: (r: Report) => Report): Report {
    const all = this.read();
    const idx = all.findIndex((r) => r.id === id);
    const current = all[idx];
    if (!current) throw new Error("البلاغ غير موجود");
    const next = fn(current);
    all[idx] = next;
    this.write(all);
    return next;
  }

  async list() {
    return this.read().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getByCode(code: string) {
    const c = normalizeTrackingCode(code);
    return this.read().find((r) => r.code === c) ?? null;
  }

  async create(input: NewReportInput) {
    const all = this.read();
    let code = generateTrackingCode();
    while (all.some((r) => r.code === code)) code = generateTrackingCode();
    const now = new Date().toISOString();
    const report: Report = {
      id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      code,
      ...input,
      description: input.description.trim(),
      status: "submitted",
      priority: "unset",
      createdAt: now,
      updatedAt: now,
      timeline: [{ status: "submitted", at: now, note: "تم استلام البلاغ من المواطن" }],
      ai: { state: "not_configured" },
    };
    this.write([report, ...all]);
    return report;
  }

  async updateStatus(id: string, status: ReportStatus, note?: string) {
    return this.patch(id, (r) => {
      const at = new Date().toISOString();
      return { ...r, status, updatedAt: at, timeline: [...r.timeline, { status, at, note }] };
    });
  }

  async updatePriority(id: string, priority: Priority) {
    return this.patch(id, (r) => ({ ...r, priority, updatedAt: new Date().toISOString() }));
  }

  async remove(id: string) {
    this.write(this.read().filter((r) => r.id !== id));
  }

  async clearDemo() {
    this.write(this.read().filter((r) => !r.isDemo));
  }
}
