const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 symbols → unbiased with a byte mask
export const CODE_LENGTH = 8;

function secureRandomBytes(n: number): Uint8Array {
  const bytes = new Uint8Array(n);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

/** Public tracking code: "CE-" + 8 unambiguous characters from a CSPRNG (~40 bits). */
export function generateTrackingCode(randomBytes: (n: number) => Uint8Array = secureRandomBytes): string {
  const bytes = randomBytes(CODE_LENGTH);
  let out = "";
  for (let i = 0; i < CODE_LENGTH; i++) out += ALPHABET[(bytes[i] ?? 0) & 31];
  return `CE-${out}`;
}

export function normalizeTrackingCode(input: string): string {
  const cleaned = input.trim().toUpperCase().replace(/\s+/g, "");
  if (!cleaned) return "";
  return cleaned.startsWith("CE-") ? cleaned : cleaned.startsWith("CE") ? `CE-${cleaned.slice(2)}` : `CE-${cleaned}`;
}

/** Accepts 6-character demo codes and 8-character live codes. */
export function isValidTrackingCode(code: string): boolean {
  return /^CE-[A-HJ-NP-Z2-9]{6,8}$/.test(code);
}
