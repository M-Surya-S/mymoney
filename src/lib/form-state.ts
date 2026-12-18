import * as z from "zod";
import type { ServiceResult } from "@/lib/services/result";

/** Hasil Server Action yang dibaca form lewat useActionState. */
export type FormState = {
  /** Pesan error per kolom. */
  errors?: Partial<Record<string, string[]>>;
  /** Pesan error umum (bukan milik satu kolom). */
  message?: string;
  /** Isian terakhir, supaya form tidak kosong lagi saat ada error. */
  values?: Record<string, string>;
  /** Pesan berhasil, untuk form yang tetap terbuka setelah menyimpan. */
  success?: string;
  /** id data yang baru disimpan; dipakai sebagai `key` untuk mengosongkan form. */
  savedId?: number;
};

export function readForm<K extends string>(formData: FormData, keys: readonly K[]) {
  const values = {} as Record<K, string>;
  for (const key of keys) {
    const value = formData.get(key);
    values[key] = typeof value === "string" ? value : "";
  }
  return values;
}

export function validationErrorState(error: z.ZodError, values: Record<string, string>): FormState {
  return { errors: z.flattenError(error).fieldErrors, values };
}

export function serviceErrorState(
  result: Extract<ServiceResult, { ok: false }>,
  values?: Record<string, string>,
): FormState {
  return result.field
    ? { errors: { [result.field]: [result.error] }, values }
    : { message: result.error, values };
}

/** id dari .bind() di client bisa diubah orang, jadi diperiksa lagi. */
export function assertId(id: unknown): number {
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) {
    throw new Error("ID tidak valid.");
  }
  return id;
}
