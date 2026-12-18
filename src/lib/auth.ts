import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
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
  return verifySessionToken(token, getSessionSecret());
}

export async function requireAuth(): Promise<void> {
  if (!(await isAuthenticated())) redirect("/login");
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
