// Membatasi percobaan dengan jendela geser (sliding window). Dipakai untuk
// percobaan login (kuncinya id user) dan pembuatan demo (satu kunci untuk semua).
//
// Untuk login, hitungannya per user, bukan per IP: header IP seperti
// X-Forwarded-For bisa dipalsukan untuk menghindari batas per IP. Akibatnya,
// orang yang tahu username pemilik bisa mengunci login selama 15 menit. Sesi
// yang sudah aktif tidak terpengaruh.
// Disimpan di memori, jadi ter-reset saat server restart (cukup untuk 1 proses).

export class RateLimiter<Key> {
  /** Waktu setiap percobaan yang masih dihitung, per kunci. */
  private readonly attempts = new Map<Key, number[]>();

  constructor(
    private readonly maxAttempts: number,
    private readonly windowMs: number,
  ) {}

  /**
   * Catat satu percobaan, atau tolak kalau batasnya sudah tercapai. Dipanggil
   * sebelum pekerjaannya dimulai. Memeriksa dan mencatat terjadi dalam satu
   * langkah tanpa `await`, jadi percobaan yang dikirim serentak tidak bisa
   * lolos bersama-sama sebelum satu pun tercatat.
   */
  attempt(key: Key, now: number = Date.now()): { blocked: boolean; retryAfterMs: number } {
    const recent = (this.attempts.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.maxAttempts) {
      return { blocked: true, retryAfterMs: recent[0] + this.windowMs - now };
    }
    this.attempts.set(key, [...recent, now]);
    return { blocked: false, retryAfterMs: 0 };
  }

  /** Hapus hitungan kunci ini, misalnya setelah password terbukti benar. */
  reset(key: Key): void {
    this.attempts.delete(key);
  }
}
