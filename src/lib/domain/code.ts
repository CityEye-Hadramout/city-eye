const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Public tracking code: "CE-" + 6 unambiguous characters. */
export function generateTrackingCode(random: () => number = Math.random): string {
  let out = "";
  for (let i = 0; i < 6; i++) out += ALPHABET[Math.floor(random() * ALPHABET.length)];
  return `CE-${out}`;
}

export function normalizeTrackingCode(input: string): string {
  const cleaned = input.trim().toUpperCase().replace(/\s+/g, "");
  if (!cleaned) return "";
  return cleaned.startsWith("CE-") ? cleaned : cleaned.startsWith("CE") ? `CE-${cleaned.slice(2)}` : `CE-${cleaned}`;
}

export function isValidTrackingCode(code: string): boolean {
  return /^CE-[A-HJ-NP-Z2-9]{6}$/.test(code);
}
