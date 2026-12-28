import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type UserId } from "@/db/schema";
import type { LoginRateLimiter } from "./login-rate-limiter";
import { verifyPassword } from "./password";

// Tidak ditaruh di services/: fungsi di sana wajib menerima userId, sedangkan
// di sini user-nya justru sedang dicari.

export type LoginResult = { ok: true; userId: UserId } | { ok: false; error: string };

/** Periksa username dan password. Pesannya tidak memberi tahu mana yang salah. */
export async function checkLogin(
  input: { username: string; password: string },
  limiter: LoginRateLimiter,
): Promise<LoginResult> {
  const wrong: LoginResult = { ok: false, error: "Username atau password salah." };

  // Collation MySQL menganggap "Surya" dan "surya" sama. Karena itu batas
  // percobaan dihitung per id user, bukan per teks yang diketik.
  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.username, input.username));

  // Ditolak sebelum menghitung hash. Satu hash memakai sekitar 128 MB memori,
  // jadi menghitungnya untuk username acak membuat server mudah dilumpuhkan.
  // User demo tidak punya password, jadi tidak bisa masuk lewat sini.
  if (!user?.passwordHash) return wrong;

  const { blocked, retryAfterMs } = limiter.attempt(user.id);
  if (blocked) {
    const minutes = Math.ceil(retryAfterMs / 60_000);
    return { ok: false, error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${minutes} menit.` };
  }

  if (!(await verifyPassword(input.password, user.passwordHash))) return wrong;

  limiter.reset(user.id);
  return { ok: true, userId: user.id };
}
