import type { UserId } from "@/db/schema";

// Membatasi percobaan login dengan jendela geser (sliding window).
// Hitungannya per user, bukan per IP: header IP seperti X-Forwarded-For bisa
// dipalsukan untuk menghindari batas per IP. Akibatnya, orang yang tahu username
// pemilik bisa mengunci login selama 15 menit. Sesi yang sudah aktif tidak
// terpengaruh.
// Disimpan di memori, jadi ter-reset saat server restart (cukup untuk 1 proses).

export class LoginRateLimiter {
  /** Waktu percobaan setiap user yang belum terbukti benar. */
  private readonly attempts = new Map<UserId, number[]>();

  constructor(
    private readonly maxAttempts = 5,
    private readonly windowMs = 15 * 60_000,
  ) {}

  /**
   * Catat satu percobaan, atau tolak kalau batasnya sudah tercapai. Dipanggil
   * sebelum password diperiksa. Memeriksa dan mencatat terjadi dalam satu
   * langkah tanpa `await`, jadi percobaan yang dikirim serentak tidak bisa
   * lolos bersama-sama sebelum satu pun tercatat.
   */
  attempt(userId: UserId, now: number = Date.now()): { blocked: boolean; retryAfterMs: number } {
    const recent = (this.attempts.get(userId) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.maxAttempts) {
      return { blocked: true, retryAfterMs: recent[0] + this.windowMs - now };
    }
    this.attempts.set(userId, [...recent, now]);
    return { blocked: false, retryAfterMs: 0 };
  }

  /** Hapus hitungan user ini setelah password-nya terbukti benar. */
  reset(userId: UserId): void {
    this.attempts.delete(userId);
  }
}
