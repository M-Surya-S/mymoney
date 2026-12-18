import * as z from "zod";
import { isValidIsoDate } from "@/lib/date";
import { parseRupiah } from "@/lib/money";

// Skema bersama untuk isian transaksi dari FormData (semua nilai berupa teks).

/** Nominal rupiah > 0, dari teks seperti "25.000". */
const positiveAmount = z.string().transform((value, ctx) => {
  const amount = parseRupiah(value);
  if (amount === null) {
    ctx.addIssue({ code: "custom", message: "Nominal tidak valid. Contoh: 25.000" });
    return z.NEVER;
  }
  if (amount <= 0) {
    ctx.addIssue({ code: "custom", message: "Nominal harus lebih dari 0." });
    return z.NEVER;
  }
  return amount;
});

/** id dari <select>: teks angka menjadi number. */
const selectedId = (message: string) =>
  z.string().regex(/^[1-9]\d{0,9}$/, message).transform(Number);

const date = z.string().refine(isValidIsoDate, "Tanggal tidak valid.");

const note = z
  .string()
  .trim()
  .max(255, "Catatan maksimal 255 karakter.")
  .transform((value) => (value === "" ? null : value));

export const IncomeExpenseSchema = z.object({
  type: z.enum(["income", "expense"], { error: "Pilih jenis transaksi." }),
  amount: positiveAmount,
  accountId: selectedId("Pilih akun."),
  categoryId: selectedId("Pilih pos."),
  date,
  note,
});

export type IncomeExpenseInput = z.output<typeof IncomeExpenseSchema>;
