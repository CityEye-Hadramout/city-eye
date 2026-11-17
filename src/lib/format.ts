export function formatDateAr(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatNumberAr(n: number): string {
  return new Intl.NumberFormat("ar").format(n);
}
