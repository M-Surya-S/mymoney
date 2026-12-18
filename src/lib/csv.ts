// Pembuat CSV sederhana untuk ekspor transaksi.

/**
 * Pemisah kolom titik koma: Excel dengan pengaturan wilayah Indonesia memakai
 * koma sebagai tanda desimal, jadi ia membaca CSV dengan pemisah ";".
 * Google Sheets mendeteksi pemisahnya sendiri.
 */
export const CSV_SEPARATOR = ";";

/** BOM supaya Excel membaca file sebagai UTF-8 (huruf seperti "é" tidak rusak). */
export const CSV_BOM = "\uFEFF";

type Cell = string | number | null;

/**
 * Satu sel CSV. Teks yang diawali = + - @ (atau tab/CR) bisa dijalankan
 * spreadsheet sebagai rumus (CSV/formula injection), jadi diberi awalan '.
 * Angka tidak diubah, sehingga nominal negatif tetap terbaca sebagai angka.
 */
export function csvCell(value: Cell): string {
  if (value === null) return "";
  if (typeof value === "number") return String(value);

  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  // Sel yang berisi pemisah, tanda kutip, atau baris baru dibungkus tanda kutip;
  // tanda kutip di dalamnya digandakan.
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Baris-baris CSV (baris pertama header), diakhiri CRLF seperti standar RFC 4180. */
export function toCsv(rows: readonly (readonly Cell[])[]): string {
  return CSV_BOM + rows.map((row) => row.map(csvCell).join(CSV_SEPARATOR)).join("\r\n") + "\r\n";
}
