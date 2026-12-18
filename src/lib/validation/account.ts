import * as z from "zod";
import { ACCOUNT_TYPES } from "@/db/schema";
import { isValidIsoDate } from "@/lib/date";
import { parseRupiah } from "@/lib/money";

// Satu skema untuk form dan Server Action. Input berupa teks dari FormData.
export const AccountInputSchema = z
  .object({
    name: z.string().trim().min(1, "Nama wajib diisi.").max(50, "Nama maksimal 50 karakter."),
    type: z.enum(ACCOUNT_TYPES, { error: "Pilih jenis akun." }),
    // Untuk paylater kolom ini berisi sisa utang (positif).
    openingAmount: z.string().transform((value, ctx) => {
      const amount = parseRupiah(value);
      if (amount === null) {
        ctx.addIssue({ code: "custom", message: "Nominal tidak valid. Contoh: 1.500.000" });
        return z.NEVER;
      }
      return amount;
    }),
    openingDate: z.string().refine(isValidIsoDate, "Tanggal tidak valid."),
  })
  .transform(({ openingAmount, ...rest }) => ({
    ...rest,
    // Paylater adalah utang, jadi saldonya negatif. Hindari -0.
    openingBalance: rest.type === "paylater" && openingAmount !== 0 ? -openingAmount : openingAmount,
  }));

export type AccountInput = z.output<typeof AccountInputSchema>;
