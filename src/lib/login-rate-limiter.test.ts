import { describe, expect, it } from "vitest";
import type { UserId } from "@/db/schema";
import { LoginRateLimiter } from "./login-rate-limiter";

const MIN = 60_000;
const SURYA = 1 as UserId;
const TEMAN = 2 as UserId;

describe("LoginRateLimiter", () => {
  it("memblokir percobaan ke-6 dalam 15 menit", () => {
    const limiter = new LoginRateLimiter(5, 15 * MIN);
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) expect(limiter.attempt(SURYA, t0 + i * MIN).blocked).toBe(false);

    // percobaan pertama keluar dari jendela pada t0 + 15 menit
    expect(limiter.attempt(SURYA, t0 + 5 * MIN)).toEqual({ blocked: true, retryAfterMs: 10 * MIN });
  });

  it("terbuka lagi setelah percobaan lama keluar dari jendela, tanpa diperpanjang yang ditolak", () => {
    const limiter = new LoginRateLimiter(5, 15 * MIN);
    for (let i = 0; i < 5; i++) limiter.attempt(SURYA, i);
    for (let i = 0; i < 20; i++) expect(limiter.attempt(SURYA, 15 * MIN - 1).blocked).toBe(true);
    expect(limiter.attempt(SURYA, 15 * MIN).blocked).toBe(false);
  });

  it("reset menghapus hitungan setelah login berhasil", () => {
    const limiter = new LoginRateLimiter(5, 15 * MIN);
    for (let i = 0; i < 5; i++) limiter.attempt(SURYA, i);
    limiter.reset(SURYA);
    expect(limiter.attempt(SURYA, 10).blocked).toBe(false);
  });

  it("hitungan setiap user terpisah", () => {
    const limiter = new LoginRateLimiter(5, 15 * MIN);
    for (let i = 0; i < 5; i++) limiter.attempt(SURYA, i);
    expect(limiter.attempt(TEMAN, 10).blocked).toBe(false);
    limiter.reset(TEMAN);
    expect(limiter.attempt(SURYA, 10).blocked).toBe(true);
  });
});
