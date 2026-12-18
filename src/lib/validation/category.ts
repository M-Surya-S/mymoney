import * as z from "zod";
import { CATEGORY_KINDS } from "@/db/schema";

const name = z.string().trim().min(1, "Nama wajib diisi.").max(50, "Nama maksimal 50 karakter.");

export const CategoryCreateSchema = z.object({
  name,
  kind: z.enum(CATEGORY_KINDS, { error: "Pilih jenis pos." }),
});

// Jenis pos tidak bisa diubah setelah dibuat, supaya transaksi lama tetap konsisten
// (pengeluaran selalu memakai pos pengeluaran).
export const CategoryUpdateSchema = z.object({ name });

export type CategoryCreateInput = z.output<typeof CategoryCreateSchema>;
export type CategoryUpdateInput = z.output<typeof CategoryUpdateSchema>;
