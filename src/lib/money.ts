// Uang selalu bilangan bulat rupiah (number aman sampai ~9 kuadriliun).

const thousands = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** "Rp1.500.000", "-Rp282.000" */
export function formatRupiah(amount: number): string {
  const formatted = `Rp${thousands.format(Math.abs(amount))}`;
  return amount < 0 ? `-${formatted}` : formatted;
}

/** Format digit mentah untuk tampilan kolom input: "1500000" -> "1.500.000". */
export function formatThousands(digits: string): string {
  return digits === "" ? "" : thousands.format(Number(digits));
}

/**
 * Teks dari form ("1.500.000", "Rp 25.000", "1500000") menjadi angka.
 * Hanya nominal bulat >= 0; selain itu null. Maksimal 15 digit.
 */
export function parseRupiah(input: string): number | null {
  const cleaned = input.trim().replace(/^Rp\s*/i, "");
  if (!/^\d{1,3}(\.\d{3})*$|^\d+$/.test(cleaned)) return null;
  const digits = cleaned.replaceAll(".", "");
  if (digits.length > 15) return null;
  return Number(digits);
}
