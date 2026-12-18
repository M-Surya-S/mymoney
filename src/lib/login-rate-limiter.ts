// Membatasi percobaan login yang gagal dengan jendela geser (sliding window).
// Hitungannya global, bukan per IP: penggunanya hanya satu orang, dan header
// IP seperti X-Forwarded-For bisa dipalsukan untuk menghindari batas per IP.
// Disimpan di memori, jadi ter-reset saat server restart (cukup untuk 1 proses).

export class LoginRateLimiter {
  private failures: number[] = [];

  constructor(
    private readonly maxAttempts = 5,
    private readonly windowMs = 15 * 60_000,
  ) {}

  private prune(now: number) {
    this.failures = this.failures.filter((t) => now - t < this.windowMs);
  }

  check(now: number = Date.now()): { blocked: boolean; retryAfterMs: number } {
    this.prune(now);
    if (this.failures.length < this.maxAttempts) return { blocked: false, retryAfterMs: 0 };
    return { blocked: true, retryAfterMs: this.failures[0] + this.windowMs - now };
  }

  recordFailure(now: number = Date.now()) {
    this.prune(now);
    this.failures.push(now);
  }

  reset() {
    this.failures = [];
  }
}
