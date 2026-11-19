/** Image checks shared by server and tests. Validates real file content, not the declared MIME. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

export function sniffImageType(bytes: Uint8Array): AllowedImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  )
    return "image/png";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  )
    return "image/webp";
  return null;
}

export const EXT: Record<AllowedImageType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export type ImageCheck =
  | { ok: true; bytes: Uint8Array; type: AllowedImageType }
  | { ok: false; error: string };

/** Decodes a data: URL and validates type (by content) and size. */
export function decodeAndValidateImage(dataUrl: string): ImageCheck {
  const m = /^data:([a-z/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl);
  if (!m) return { ok: false, error: "صيغة الصورة غير صالحة" };
  const b64 = (m[2] ?? "").replace(/\s+/g, "");
  if ((b64.length * 3) / 4 > MAX_IMAGE_BYTES + 4) return { ok: false, error: "حجم الصورة يتجاوز 5 ميغابايت" };
  let bytes: Uint8Array;
  try {
    const bin = atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } catch {
    return { ok: false, error: "تعذر قراءة الصورة" };
  }
  if (bytes.length === 0) return { ok: false, error: "الصورة فارغة" };
  if (bytes.length > MAX_IMAGE_BYTES) return { ok: false, error: "حجم الصورة يتجاوز 5 ميغابايت" };
  const type = sniffImageType(bytes);
  if (!type) return { ok: false, error: "نوع الصورة غير مدعوم (JPEG أو PNG أو WebP فقط)" };
  return { ok: true, bytes, type };
}
