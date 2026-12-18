import { describe, expect, it } from "vitest";
import { SESSION_MAX_AGE_SECONDS, createSessionToken, verifySessionToken } from "./session-token";

const SECRET = "a".repeat(64);
const NOW = Date.UTC(2026, 11, 18, 8, 0, 0);

describe("session token", () => {
  it("token baru valid dan berlaku 30 hari", () => {
    const { token, expiresAt } = createSessionToken(SECRET, NOW);
    expect(SESSION_MAX_AGE_SECONDS).toBe(30 * 24 * 60 * 60);
    expect(expiresAt.getTime()).toBe(NOW + SESSION_MAX_AGE_SECONDS * 1000);
    expect(verifySessionToken(token, SECRET, NOW)).toBe(true);
  });

  it("ditolak setelah kedaluwarsa", () => {
    const { token, expiresAt } = createSessionToken(SECRET, NOW);
    expect(verifySessionToken(token, SECRET, expiresAt.getTime() - 1)).toBe(true);
    expect(verifySessionToken(token, SECRET, expiresAt.getTime())).toBe(false);
  });

  it("ditolak kalau secret berbeda", () => {
    const { token } = createSessionToken(SECRET, NOW);
    expect(verifySessionToken(token, "b".repeat(64), NOW)).toBe(false);
  });

  it("ditolak kalau masa berlaku diubah (tanda tangan tidak cocok)", () => {
    const { token } = createSessionToken(SECRET, NOW);
    const [version, exp, sig] = token.split(".");
    const tampered = `${version}.${Number(exp) + 1_000_000}.${sig}`;
    expect(verifySessionToken(tampered, SECRET, NOW)).toBe(false);
  });

  it("ditolak untuk nilai kosong atau rusak", () => {
    for (const bad of [undefined, "", "abc", "v1.123", "v1.abc.def", "v2.1.x"]) {
      expect(verifySessionToken(bad, SECRET, NOW)).toBe(false);
    }
  });
});
