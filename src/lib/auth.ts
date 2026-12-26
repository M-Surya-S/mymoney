import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { getOwnerId } from "@/db/owner";
import type { UserId } from "@/db/schema";
import {
  SESSION_COOKIE,
  createSessionToken,
  getSessionSecret,
  verifySessionToken,
} from "./session-token";

// Data Access Layer untuk auth. proxy.ts hanya pemeriksaan awal; setiap
// Server Action yang mengubah data wajib memanggil requireAuth() sendiri.

export async function isAuthenticated(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // verifySessionToken membaca Date.now() untuk cek kedaluwarsa. Dengan
  // partialPrefetching, Next.js bisa prerender halaman dengan cookie sudah
  // tersedia, jadi waktu harus ditandai "dibaca saat request" lewat io():
  // menunda saat prerender, langsung selesai saat request sungguhan.
  await io();
  return verifySessionToken(token, getSessionSecret());
}

export type CurrentUser = { id: UserId; isDemo: boolean };

/** Pastikan sudah login, lalu kembalikan user-nya. Belum login: pindah ke /login. */
export async function requireAuth(): Promise<CurrentUser> {
  if (!(await isAuthenticated())) redirect("/login");
  // Cookie sesi belum menyimpan siapa yang login (baru di tahap 9c). Selama
  // login masih satu password, yang login pasti pemilik.
  return { id: await getOwnerId(db), isDemo: false };
}

export async function startSession(): Promise<void> {
  const { token, expiresAt } = createSessionToken(getSessionSecret());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, // tidak bisa dibaca JavaScript di browser
    // Cookie Secure hanya terkirim lewat HTTPS. Diatur ulang saat fase deploy.
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
