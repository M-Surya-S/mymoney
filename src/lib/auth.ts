import "server-only";
import { eq } from "drizzle-orm";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { users, type UserId } from "@/db/schema";
import {
  SESSION_COOKIE,
  createSessionToken,
  getSessionSecret,
  readSessionToken,
} from "./session-token";

// Data Access Layer untuk auth. proxy.ts hanya pemeriksaan awal; setiap
// halaman, Server Action, dan Route Handler yang membaca atau mengubah data
// memeriksa sendiri siapa yang login.

const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60_000;

/** `demoExpiresAt` hanya terisi untuk user demo. */
export type CurrentUser = { id: UserId; demoExpiresAt: Date | null };

/**
 * User yang sedang login, atau null kalau belum login.
 *
 * cache() dari React menyimpan hasilnya selama satu halaman dirender. Beberapa
 * komponen boleh meminta user ini, dan database hanya ditanya sekali. Hasilnya
 * tidak pernah terbawa ke request lain. Di Server Action dan Route Handler
 * cache() tidak berpengaruh: setiap panggilan bertanya lagi ke database.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // readSessionToken membaca Date.now() untuk cek kedaluwarsa. Dengan
  // partialPrefetching, Next.js bisa prerender halaman dengan cookie sudah
  // tersedia, jadi waktu harus ditandai "dibaca saat request" lewat io():
  // menunda saat prerender, langsung selesai saat request sungguhan.
  await io();
  const userId = readSessionToken(token, getSessionSecret());
  if (userId === null) return null;

  // Cookie yang sah belum cukup: user-nya bisa saja sudah dihapus.
  const [user] = await db
    .select({ id: users.id, demoExpiresAt: users.demoExpiresAt })
    .from(users)
    .where(eq(users.id, userId));
  if (!user) return null;
  if (user.demoExpiresAt === null) return user;

  // Data demo baru dihapus pada jadwal pembersihan berikutnya, jadi demo yang
  // waktunya habis masih bisa ada di database sampai 10 menit.
  return user.demoExpiresAt.getTime() > Date.now() ? user : null;
});

/**
 * Pastikan sudah login, lalu kembalikan user-nya. Kalau tidak, pindah ke halaman
 * login. `?sesi=habis` membuat proxy.ts membuka halaman itu walaupun cookie-nya
 * masih sah, misalnya milik user yang sudah dihapus. Tanpa itu, "/" dan "/login"
 * saling mengalihkan tanpa henti.
 */
export async function requireAuth(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?sesi=habis");
  return user;
}

/** Mulai sesi 30 hari, atau sampai `expiresAt` untuk demo. */
export async function startSession(
  userId: UserId,
  expiresAt: Date = new Date(Date.now() + SESSION_LIFETIME_MS),
): Promise<void> {
  const token = createSessionToken(userId, getSessionSecret(), expiresAt);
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
