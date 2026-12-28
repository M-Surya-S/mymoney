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

/**
 * Sisa waktu dalam milidetik -> "11 jam 45 menit", atau null kalau sudah habis.
 * Dibulatkan ke atas per menit, jadi "0 menit" tidak pernah tampil.
 */
export function formatSisaWaktu(ms: number): string | null {
  if (ms <= 0) return null;
  const minutes = Math.ceil(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && `${hours} jam`, rest > 0 && `${rest} menit`].filter(Boolean).join(" ");
}

/** Rentang bulan dari tanggal "YYYY-MM-DD": awal bulan dan awal bulan berikutnya. */
export function monthRange(isoDate: string): { start: string; end: string } {
  const [y, m] = isoDate.split("-").map(Number);
  const start = `${y}-${String(m).padStart(2, "0")}-01`;
  const end = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  return { start, end };
}

const monthFormatter = new Intl.DateTimeFormat("id-ID", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12-18" -> "Desember 2026" */
export function formatBulan(isoDate: string): string {
  const [y, m] = isoDate.split("-").map(Number);
  return monthFormatter.format(new Date(Date.UTC(y, m - 1, 1)));
}

/** Geser bulan "YYYY-MM" sebanyak n bulan (boleh negatif). */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

const dayFormatter = new Intl.DateTimeFormat("id-ID", { weekday: "long", timeZone: "UTC" });

/** "2026-12-18" -> "Jumat, 18 Des 2026" */
export function formatHari(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return `${dayFormatter.format(new Date(Date.UTC(y, m - 1, d)))}, ${formatTanggal(isoDate)}`;
}
