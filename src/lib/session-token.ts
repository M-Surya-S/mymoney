import { createHmac, timingSafeEqual } from "node:crypto";
import type { UserId } from "@/db/schema";

// Sesi tanpa database: cookie berisi "v2.<userId>.<expiresAtMs>.<tanda tangan>".
// Tanda tangan = HMAC-SHA256(SESSION_SECRET, "v2.<userId>.<expiresAtMs>"). Tanpa
// secret, orang lain tidak bisa membuat token, memperpanjangnya, atau mengganti
// id user di dalamnya. Cookie v1 (sebelum ada username) tidak berlaku lagi.
// Dipakai di proxy.ts dan server, jadi file ini tidak boleh memakai "server-only".

export const SESSION_COOKIE = "mymoney_session";
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const TOKEN_PATTERN = /^(v2\.([1-9]\d*)\.(\d+))\.([\w-]+)$/;

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createSessionToken(userId: UserId, secret: string, now: number = Date.now()) {
  const expiresAt = new Date(now + SESSION_MAX_AGE_SECONDS * 1000);
  const payload = `v2.${userId}.${expiresAt.getTime()}`;
  return { token: `${payload}.${sign(payload, secret)}`, expiresAt };
}

/** Id user di dalam token, atau null kalau tokennya palsu, rusak, atau kedaluwarsa. */
export function readSessionToken(
  token: string | undefined,
  secret: string,
  now: number = Date.now(),
): UserId | null {
  const match = token?.match(TOKEN_PATTERN);
  if (!match) return null;
  const [, payload, userId, expiresAt, signature] = match;

  const expected = Buffer.from(sign(payload, secret));
  const actual = Buffer.from(signature);
  // timingSafeEqual: waktu perbandingan tidak membocorkan berapa karakter yang cocok.
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  if (Number(expiresAt) <= now) return null;

  // Satu-satunya tempat angka biasa dijadikan UserId. Tanda tangannya
  // membuktikan bahwa id ini ditulis oleh server saat user itu login.
  return Number(userId) as UserId;
}

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET belum diisi (minimal 32 karakter). Jalankan `npm run auth:setup`.");
  }
  return secret;
}
