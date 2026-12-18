import { describe, expect, it } from "vitest";
import { LoginRateLimiter } from "./login-rate-limiter";

const MIN = 60_000;

describe("LoginRateLimiter", () => {
  it("memblokir setelah 5 kali gagal dalam 15 menit", () => {
    const limiter = new LoginRateLimiter(5, 15 * MIN);
    const t0 = 1_000_000;
    for (let i = 0; i < 4; i++) limiter.recordFailure(t0 + i * MIN);
    expect(limiter.check(t0 + 4 * MIN).blocked).toBe(false);

    limiter.recordFailure(t0 + 4 * MIN);
    const status = limiter.check(t0 + 5 * MIN);
    expect(status.blocked).toBe(true);
    // gagal pertama keluar dari jendela pada t0 + 15 menit
    expect(status.retryAfterMs).toBe(10 * MIN);
  });

  it("terbuka lagi setelah percobaan lama keluar dari jendela", () => {
    const limiter = new LoginRateLimiter(5, 15 * MIN);
    for (let i = 0; i < 5; i++) limiter.recordFailure(i);
    expect(limiter.check(15 * MIN - 1).blocked).toBe(true);
    expect(limiter.check(15 * MIN).blocked).toBe(false);
  });

  it("reset menghapus hitungan setelah login berhasil", () => {
    const limiter = new LoginRateLimiter(5, 15 * MIN);
    for (let i = 0; i < 5; i++) limiter.recordFailure(i);
    limiter.reset();
    expect(limiter.check(10).blocked).toBe(false);
  });
});
