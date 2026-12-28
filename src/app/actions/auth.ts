"use server";

import { RedirectType, redirect } from "next/navigation";
import { endSession, startSession } from "@/lib/auth";
import { readForm, validationErrorState, type FormState } from "@/lib/form-state";
import { checkLogin } from "@/lib/login";
import { LoginRateLimiter } from "@/lib/login-rate-limiter";
import { LoginSchema } from "@/lib/validation/login";

// Disimpan di globalThis supaya hitungan tidak ter-reset saat hot reload.
const globalForLimiter = globalThis as unknown as { loginAttempts?: LoginRateLimiter };
const limiter = (globalForLimiter.loginAttempts ??= new LoginRateLimiter());

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const input = readForm(formData, ["username", "password"]);
  // Yang dikirim balik ke form hanya username, tidak pernah password.
  const values = { username: input.username };

  const parsed = LoginSchema.safeParse(input);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await checkLogin(parsed.data, limiter);
  if (!result.ok) return { message: result.error, values };

  await startSession(result.userId);
  // replace: halaman login tidak tersisa di riwayat browser, jadi tombol
  // Kembali tidak membukanya lagi.
  redirect("/", RedirectType.replace);
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}
