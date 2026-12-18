import * as z from "zod";
import { parseRupiah } from "@/lib/money";

/** id dari <select>: teks angka menjadi number. */
const selectedId = (message: string) =>
  z.string().regex(/^[1-9]\d{0,9}$/, message).transform(Number);

/** Nominal preset boleh kosong (diisi saat mencatat); kalau diisi harus > 0. */
const optionalAmount = z.string().transform((value, ctx) => {
  if (value.trim() === "") return null;
  const amount = parseRupiah(value);
  if (amount === null) {
    ctx.addIssue({ code: "custom", message: "Nominal tidak valid. Contoh: 25.000" });
    return z.NEVER;
  }
  if (amount <= 0) {
    ctx.addIssue({ code: "custom", message: "Nominal harus lebih dari 0, atau kosongkan." });
    return z.NEVER;
  }
  return amount;
});

export const PresetSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi.").max(50, "Nama maksimal 50 karakter."),
  categoryId: selectedId("Pilih pos."),
  accountId: selectedId("Pilih akun."),
  amount: optionalAmount,
});

export type PresetInput = z.output<typeof PresetSchema>;
