// Server-only: report persistence with the service-role client.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  generateTrackingCode,
  isValidTrackingCode,
  normalizeTrackingCode,
} from "@/lib/domain/code";
import type {
  PublicReport,
  PublicStats,
  TrackedReport,
} from "@/lib/domain/types";
import { isAiConfigured } from "@/services/ai/gateway.server";
import { decodeAndValidateImage, EXT } from "./image-validation";
import { parseAi, toPublicReport, toTrackedReport } from "./mappers";
import type { NewReportPayload } from "./validation";

export const BUCKET = "report-images";
const SIGNED_URL_SECONDS = 600;

export async function createReport(
  data: NewReportPayload
): Promise<{ id: string; code: string; aiState: string }> {

  const existing = await supabaseAdmin
    .from("reports")
    .select("id, code, ai")
    .eq("submission_key", data.submissionKey)
    .maybeSingle();

  if (existing.data) {
    return {
      id: existing.data.id,
      code: existing.data.code,
      aiState: parseAi(existing.data.ai).state,
    };
  }

  let image: {
    bytes: Uint8Array;
    type: keyof typeof EXT;
  } | null = null;

  if (data.imageDataUrl) {
    const check = decodeAndValidateImage(data.imageDataUrl);
    if (!check.ok) throw new Error(check.error);

    image = {
      bytes: check.bytes,
      type: check.type,
    };
  }

  const ai = isAiConfigured()
    ? {
        state: "queued",
        queuedAt: new Date().toISOString(),
      }
    : {
        state: "not_configured",
      };

  let row: { id: string; code: string } | null = null;

  for (let attempt = 0; attempt < 5 && !row; attempt++) {
    const { data: inserted, error } = await supabaseAdmin
      .from("reports")
      .insert({
        code: generateTrackingCode(),
        submission_key: data.submissionKey,
        category: data.category,
        description: data.description,
        lat: data.lat,
        lng: data.lng,
        address: data.address ?? null,
        reporter_name: data.reporterName ?? null,
        reporter_contact: data.reporterContact ?? null,
        status: "submitted",
        priority: "unset",
        is_demo: false,
        ai,
      })
      .select("id, code")
      .single();

    if (!error) {
      row = inserted;
      break;
    }

    if (
      error.code === "23505" &&
      error.message.includes("submission_key")
    ) {
      const again = await supabaseAdmin
        .from("reports")
        .select("id, code, ai")
        .eq("submission_key", data.submissionKey)
        .single();

      if (again.data) {
        return {
          id: again.data.id,
          code: again.data.code,
          aiState: parseAi(again.data.ai).state,
        };
      }
    }

    if (error.code !== "23505") {
      console.error(
        "[createReport] insert failed",
        error.message
      );

      throw new Error(
        "تعذر حفظ البلاغ في قاعدة البيانات. حاول مرة أخرى."
      );
    }
  }

  if (!row) {
    throw new Error(
      "تعذر إنشاء رمز تتبع فريد. حاول مرة أخرى."
    );
  }

  const rollback = async (path?: string) => {
    if (path) {
      await supabaseAdmin.storage
        .from(BUCKET)
        .remove([path]);
    }

    await supabaseAdmin
      .from("reports")
      .delete()
      .eq("id", row!.id);
  };

  let imagePath: string | undefined;

  if (image) {
    imagePath =
      `reports/${row.id}/${crypto.randomUUID()}.${EXT[image.type]}`;

    const up = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(imagePath, image.bytes, {
        contentType: image.type,
        upsert: false,
      });

    if (up.error) {
      console.error(
        "[createReport] upload failed",
        up.error.message
      );

      await rollback();

      throw new Error(
        "تعذر رفع الصورة. لم يُحفظ البلاغ — حاول مرة أخرى أو أرسله بدون صورة."
      );
    }

    const upd = await supabaseAdmin
      .from("reports")
      .update({ image_path: imagePath })
      .eq("id", row.id);

    if (upd.error) {
      await rollback(imagePath);
      throw new Error(
        "تعذر حفظ البلاغ. حاول مرة أخرى."
      );
    }
  }

  const ev = await supabaseAdmin
    .from("report_events")
    .insert({
      report_id: row.id,
      status: "submitted",
      note: "تم استلام البلاغ من المواطن",
    });

  if (ev.error) {
    await rollback(imagePath);
    throw new Error(
      "تعذر حفظ البلاغ. حاول مرة أخرى."
    );
  }

  // The four agents run in the background (startReportAnalysis / scheduled queue processor),
  // so the citizen gets the tracking code as soon as the report is saved.
  return {
    id: row.id,
    code: row.code,
    aiState: ai.state,
  };
}

export async function signedImageUrl(
  path: string | null
): Promise<string | null> {
  if (!path) return null;

  const { data } = await supabaseAdmin.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_SECONDS);

  return data?.signedUrl ?? null;
}

export async function trackByCode(
  rawCode: string
): Promise<TrackedReport | null> {

  const code = normalizeTrackingCode(rawCode);

  if (!isValidTrackingCode(code)) return null;

  const { data: r, error } = await supabaseAdmin
    .from("reports")
    .select("*")
    .eq("code", code)
    .maybeSingle();

  if (error) {
    throw new Error(
      "تعذر الاتصال بقاعدة البيانات"
    );
  }

  if (!r) return null;

  const { data: events } = await supabaseAdmin
    .from("report_events")
    .select("*")
    .eq("report_id", r.id);

  const tracked = toTrackedReport(
    r,
    events ?? [],
    await signedImageUrl(r.image_path)
  );

  // Administrative notes are hidden from the public.
  tracked.timeline = tracked.timeline.map((t) => ({
    status: t.status,
    at: t.at,
  }));

  return tracked;
}

export async function listPublic(): Promise<PublicReport[]> {

  const { data, error } = await supabaseAdmin
    .from("reports")
    .select(
      "id, category, status, priority, lat, lng, address, created_at, is_demo"
    )
    .order("created_at", { ascending: false })
    .limit(1000);

  if (error) {
    throw new Error("تعذر تحميل البلاغات");
  }

  return (data ?? []).map(toPublicReport);
}

export async function publicStats(): Promise<PublicStats> {

  const { data, error } = await supabaseAdmin
    .from("reports")
    .select("status, is_demo, ai->>state")
    .limit(5000);

  if (error) {
    throw new Error("تعذر تحميل الإحصائيات");
  }

  const rows = (data ?? []) as unknown as {
    status: string;
    is_demo: boolean;
    state: string | null;
  }[];

  const real = rows.filter((r) => !r.is_demo);

  return {
    total: real.length,

    open: real.filter(
      (r) =>
        r.status !== "resolved" &&
        r.status !== "rejected"
    ).length,

    resolved: real.filter(
      (r) => r.status === "resolved"
    ).length,

    analyzed: real.filter(
      (r) => r.state === "completed"
    ).length,

    demo: rows.length - real.length,
  };
}
/**
 * Starts (or resumes) the background analysis of one citizen report identified by its tracking code.
 * Only real reports that are waiting or stuck are touched; a report already being analysed is left alone.
 */
export async function startAnalysisByCode(rawCode: string): Promise<{ state: string }> {
  const code = normalizeTrackingCode(rawCode);
  if (!isValidTrackingCode(code)) return { state: "unknown" };
  const { data: r } = await supabaseAdmin.from("reports").select("id, ai, is_demo").eq("code", code).maybeSingle();
  if (!r || r.is_demo) return { state: "unknown" };
  const ai = parseAi(r.ai);
  if (ai.state !== "queued" && ai.state !== "running") return { state: ai.state };
  const { startQueuedReport } = await import("@/services/ai/runner.server");
  const result = await startQueuedReport(r.id);
  if (result) return { state: result.state };
  const { data: cur } = await supabaseAdmin.from("reports").select("ai").eq("id", r.id).maybeSingle();
  return { state: cur ? parseAi(cur.ai).state : "unknown" };
}
