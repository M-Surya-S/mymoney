import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { UserId } from "@/db/schema";
import { SESSION_MAX_AGE_SECONDS, createSessionToken, readSessionToken } from "./session-token";

const SECRET = "a".repeat(64);
const NOW = Date.UTC(2026, 11, 18, 8, 0, 0);
const USER = 7 as UserId;

describe("session token", () => {
  it("token baru berisi id user dan berlaku 30 hari", () => {
    const { token, expiresAt } = createSessionToken(USER, SECRET, NOW);
    expect(SESSION_MAX_AGE_SECONDS).toBe(30 * 24 * 60 * 60);
    expect(expiresAt.getTime()).toBe(NOW + SESSION_MAX_AGE_SECONDS * 1000);
    expect(readSessionToken(token, SECRET, NOW)).toBe(USER);
  });

  it("ditolak setelah kedaluwarsa", () => {
    const { token, expiresAt } = createSessionToken(USER, SECRET, NOW);
    expect(readSessionToken(token, SECRET, expiresAt.getTime() - 1)).toBe(USER);
    expect(readSessionToken(token, SECRET, expiresAt.getTime())).toBeNull();
  });

  it("ditolak kalau secret berbeda", () => {
    const { token } = createSessionToken(USER, SECRET, NOW);
    expect(readSessionToken(token, "b".repeat(64), NOW)).toBeNull();
  });

  it("ditolak kalau masa berlaku diubah (tanda tangan tidak cocok)", () => {
    const { token } = createSessionToken(USER, SECRET, NOW);
    const [version, userId, exp, sig] = token.split(".");
    const tampered = `${version}.${userId}.${Number(exp) + 1_000_000}.${sig}`;
    expect(readSessionToken(tampered, SECRET, NOW)).toBeNull();
  });

  it("ditolak kalau id user di dalamnya diganti", () => {
    const { token } = createSessionToken(USER, SECRET, NOW);
    expect(token).toMatch(/^v2\.7\./);
    expect(readSessionToken(token.replace("v2.7.", "v2.8."), SECRET, NOW)).toBeNull();
  });

  it("cookie versi lama (v1) ditolak walaupun tanda tangannya sah", () => {
    const payload = `v1.${NOW + 60_000}`;
    const signature = createHmac("sha256", SECRET).update(payload).digest("base64url");
    expect(readSessionToken(`${payload}.${signature}`, SECRET, NOW)).toBeNull();
  });

  it("ditolak untuk nilai kosong atau rusak", () => {
    const rusak = [undefined, "", "abc", "v1.123", "v1.abc.def", "v2.1.x", "v2.0.9999999999999.x"];
    for (const bad of rusak) expect(readSessionToken(bad, SECRET, NOW)).toBeNull();
  });
});
