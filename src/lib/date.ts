export const APP_TIME_ZONE = "Asia/Makassar";

// Locale en-CA menghasilkan format YYYY-MM-DD, sama dengan kolom DATE MySQL.
const isoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Tanggal hari ini di WITA dalam format "YYYY-MM-DD". */
export function todayInWITA(now: Date = new Date()): string {
  return isoDateFormatter.format(now);
}

/** True kalau "YYYY-MM-DD" adalah tanggal yang benar-benar ada. */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

// Kolom DATE tidak punya jam, jadi diformat sebagai UTC supaya tidak bergeser.
const displayDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Geser tanggal "YYYY-MM-DD" sebanyak n hari (boleh negatif). */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** "2026-12-18" -> "18 Des 2026" */
export function formatTanggal(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return displayDateFormatter.format(new Date(Date.UTC(y, m - 1, d)));
}
