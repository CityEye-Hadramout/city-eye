import { z } from "zod";
import { CATEGORY_IDS, PRIORITY_IDS, STATUS_IDS } from "@/lib/domain/types";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const newReportSchema = z.object({
  submissionKey: z.string().uuid(),
  category: z.enum(CATEGORY_IDS),
  description: z.string().trim().min(10, "اكتب وصفًا لا يقل عن 10 أحرف").max(1000, "الوصف طويل جدًا"),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  address: optionalText(200),
  reporterName: optionalText(80),
  reporterContact: optionalText(120),
  imageDataUrl: z.string().max(7_500_000).startsWith("data:image/").optional(),
});
export type NewReportPayload = z.infer<typeof newReportSchema>;

export const codeSchema = z.object({ code: z.string().trim().min(3).max(20) });
export const idSchema = z.object({ id: z.string().uuid() });
export const statusUpdateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(STATUS_IDS),
  note: z.string().trim().max(300).optional(),
});
export const priorityUpdateSchema = z.object({ id: z.string().uuid(), priority: z.enum(PRIORITY_IDS) });
export const reviewSchema = z.object({
  id: z.string().uuid(),
  outcome: z.enum(["accepted", "rejected"]),
  applyPriority: z.boolean(),
  note: z.string().trim().max(300).optional(),
});
