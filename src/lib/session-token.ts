import { createHmac, timingSafeEqual } from "node:crypto";

// Sesi tanpa database: cookie berisi "v1.<expiresAtMs>.<tanda tangan>".
// Tanda tangan = HMAC-SHA256(SESSION_SECRET, "v1.<expiresAtMs>"). Tanpa secret,
// orang lain tidak bisa membuat atau memperpanjang token.
// Dipakai di proxy.ts dan server, jadi file ini tidak boleh memakai "server-only".

export const SESSION_COOKIE = "mymoney_session";
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const VERSION = "v1";

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createSessionToken(secret: string, now: number = Date.now()) {
  const expiresAt = new Date(now + SESSION_MAX_AGE_SECONDS * 1000);
  const payload = `${VERSION}.${expiresAt.getTime()}`;
  return { token: `${payload}.${sign(payload, secret)}`, expiresAt };
}

export function verifySessionToken(
  token: string | undefined,
  secret: string,
  now: number = Date.now(),
): boolean {
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [version, exp, signature] = parts;
  if (version !== VERSION || !/^\d+$/.test(exp)) return false;

  const expected = Buffer.from(sign(`${version}.${exp}`, secret));
  const actual = Buffer.from(signature);
  // timingSafeEqual: waktu perbandingan tidak membocorkan berapa karakter yang cocok.
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;

  return Number(exp) > now;
}

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET belum diisi (minimal 32 karakter). Jalankan `npm run auth:setup`.");
  }
  return secret;
}
