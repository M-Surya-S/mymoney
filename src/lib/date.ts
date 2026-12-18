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
