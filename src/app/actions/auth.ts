"use server";

import { redirect } from "next/navigation";
import * as z from "zod";
import { endSession, startSession } from "@/lib/auth";
import { LoginRateLimiter } from "@/lib/login-rate-limiter";
import { verifyPassword } from "@/lib/password";

export type LoginState = { error?: string };

const LoginSchema = z.object({
  password: z.string().min(1, { error: "Password wajib diisi." }),
});

// Disimpan di globalThis supaya hitungan tidak ter-reset saat hot reload.
const globalForLimiter = globalThis as unknown as { loginLimiter?: LoginRateLimiter };
const limiter = (globalForLimiter.loginLimiter ??= new LoginRateLimiter());

// Batas percobaan dimatikan saat `next dev` supaya tidak terkunci ketika
// mengetes. `next build`/`next start` memakai NODE_ENV=production, jadi
// batas ini selalu aktif di server sungguhan.
// TODO(tahap 8): hapus pengecualian ini supaya batas 5 kali gagal juga aktif saat development.
const rateLimitEnabled = process.env.NODE_ENV !== "development";

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = LoginSchema.safeParse({ password: formData.get("password") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const status = limiter.check();
  if (rateLimitEnabled && status.blocked) {
    const minutes = Math.ceil(status.retryAfterMs / 60_000);
    return { error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${minutes} menit.` };
  }

  const hash = process.env.AUTH_PASSWORD_HASH;
  if (!hash) throw new Error("AUTH_PASSWORD_HASH belum diisi. Jalankan `npm run auth:setup`.");

  if (!(await verifyPassword(parsed.data.password, hash))) {
    limiter.recordFailure();
    return { error: "Password salah." };
  }

  limiter.reset();
  await startSession();
  redirect("/");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}
