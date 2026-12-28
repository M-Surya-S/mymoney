import * as z from "zod";

/**
 * Isian form login. Aturan username tidak diperiksa di sini, karena username yang
 * tidak sesuai aturan pasti tidak terdaftar dan ditolak dengan pesan yang sama.
 */
export const LoginSchema = z.object({
  username: z.string().trim().min(1, "Username wajib diisi."),
  password: z.string().min(1, "Password wajib diisi."),
});

/** Username dan password baru untuk pemilik, diisi lewat `npm run auth:setup`. */
export const OwnerLoginSchema = z.object({
  username: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z0-9._-]{3,30}$/,
      "Username 3–30 karakter: huruf, angka, titik, garis bawah, atau strip.",
    )
    .refine((name) => !/^demo-/i.test(name), 'Username tidak boleh diawali "demo-".'),
  password: z.string().min(12, "Password minimal 12 karakter."),
});
