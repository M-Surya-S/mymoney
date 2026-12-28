"use server";

import { RedirectType, redirect } from "next/navigation";
import type { UserId } from "@/db/schema";
import { endSession, startSession } from "@/lib/auth";
import { createDemo } from "@/lib/demo";
import { readForm, validationErrorState, type FormState } from "@/lib/form-state";
import { checkLogin } from "@/lib/login";
import { RateLimiter } from "@/lib/rate-limiter";
import { LoginSchema } from "@/lib/validation/login";

// Disimpan di globalThis supaya hitungan tidak ter-reset saat hot reload.
const globalForLimiter = globalThis as unknown as {
  loginAttempts?: RateLimiter<UserId>;
  demoStarts?: RateLimiter<"demo">;
};
// 5 kali gagal per 15 menit untuk setiap user.
const loginLimiter = (globalForLimiter.loginAttempts ??= new RateLimiter(5, 15 * 60_000));
// 100 demo baru per jam untuk semua pengunjung, supaya disk server tidak penuh.
const demoLimiter = (globalForLimiter.demoStarts ??= new RateLimiter(100, 60 * 60_000));

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const input = readForm(formData, ["username", "password"]);
  // Yang dikirim balik ke form hanya username, tidak pernah password.
  const values = { username: input.username };

  const parsed = LoginSchema.safeParse(input);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await checkLogin(parsed.data, loginLimiter);
  if (!result.ok) return { message: result.error, values };

  await startSession(result.userId);
  // replace: halaman login tidak tersisa di riwayat browser, jadi tombol
  // Kembali tidak membukanya lagi.
  redirect("/", RedirectType.replace);
}

/** Buat user demo sementara, lalu langsung masuk sebagai user itu. */
export async function startDemo(): Promise<FormState> {
  const demo = await createDemo(demoLimiter);
  if (!demo.ok) return { message: demo.error };

  await startSession(demo.userId, demo.expiresAt);
  redirect("/", RedirectType.replace);
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}
