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

/** Biaya admin opsional: kosong = 0. */
const optionalFee = z.string().transform((value, ctx) => {
  if (value.trim() === "") return 0;
  const amount = parseRupiah(value);
  if (amount === null) {
    ctx.addIssue({ code: "custom", message: "Biaya admin tidak valid. Contoh: 2.500" });
    return z.NEVER;
  }
  return amount;
});

export const TransferSchema = z
  .object({
    amount: positiveAmount,
    fromAccountId: selectedId("Pilih akun asal."),
    toAccountId: selectedId("Pilih akun tujuan."),
    fee: optionalFee,
    date,
    note,
  })
  .refine((t) => t.fromAccountId !== t.toAccountId, {
    path: ["toAccountId"],
    message: "Akun tujuan harus berbeda dari akun asal.",
  });

export type TransferInput = z.output<typeof TransferSchema>;

/**
 * Penyesuaian saldo: pengguna mengisi saldo asli sekarang (boleh 0).
 * Untuk paylater isiannya sisa utang (positif), sama seperti saldo awal;
 * tanda negatifnya diberikan oleh service sesuai jenis akun.
 */
export const AdjustmentSchema = z.object({
  actualAmount: z.string().transform((value, ctx) => {
    const amount = parseRupiah(value);
    if (amount === null) {
      ctx.addIssue({ code: "custom", message: "Nominal tidak valid. Contoh: 250.000" });
      return z.NEVER;
    }
    return amount;
  }),
  note,
});

export type AdjustmentInput = z.output<typeof AdjustmentSchema>;
