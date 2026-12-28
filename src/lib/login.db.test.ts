import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { users, type UserId } from "@/db/schema";
import { createTestUser, resetDb } from "@/test/db";
import { checkLogin } from "./login";
import { hashPassword, verifyPassword } from "./password";
import { RateLimiter } from "./rate-limiter";

// verifyPassword tetap yang asli; vi.fn hanya menghitung pemanggilannya.
vi.mock("./password", async (importOriginal) => {
  const original = await importOriginal<typeof import("./password")>();
  return { ...original, verifyPassword: vi.fn(original.verifyPassword) };
});

const PASSWORD = "kuda-baterai-staples";
const WRONG = { ok: false, error: "Username atau password salah." };
const BLOCKED = { ok: false, error: "Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit." };

let surya: UserId;
let limiter: RateLimiter<UserId>;

beforeEach(async () => {
  await resetDb();
  // N kecil supaya hash untuk tes cepat dihitung.
  const passwordHash = await hashPassword(PASSWORD, { N: 2 ** 10 });
  [{ id: surya }] = await db.insert(users).values({ username: "surya", passwordHash }).$returningId();
  await db.insert(users).values({ username: "teman", passwordHash });
  limiter = new RateLimiter(5, 15 * 60_000);
  vi.mocked(verifyPassword).mockClear();
});

const masuk = (username: string, password: string) => checkLogin({ username, password }, limiter);

describe("checkLogin", () => {
  it("username dan password yang benar mengembalikan id user", async () => {
    expect(await masuk("surya", PASSWORD)).toEqual({ ok: true, userId: surya });
    expect(await masuk("SURYA", PASSWORD)).toEqual({ ok: true, userId: surya });
  });

  it("username dan password yang salah mendapat pesan yang sama", async () => {
    expect(await masuk("surya", "salah")).toEqual(WRONG);
    expect(await masuk("tidak-ada", PASSWORD)).toEqual(WRONG);
  });

  it("username yang tidak ada dan user tanpa password ditolak tanpa menghitung hash", async () => {
    const besok = new Date(Date.now() + 86_400_000);
    await db.insert(users).values({ username: "demo-a", demoExpiresAt: besok });
    await createTestUser("baru");
    for (const username of ["tidak-ada", "demo-a", "baru"]) {
      expect(await masuk(username, "")).toEqual(WRONG);
    }
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it("dari 20 percobaan serentak hanya 5 yang memeriksa password", async () => {
    const names = Array.from({ length: 20 }, (_, i) => (i % 2 ? "surya" : "SURYA"));
    await Promise.all(names.map((name) => masuk(name, "salah")));
    expect(verifyPassword).toHaveBeenCalledTimes(5);
    expect(await masuk("surya", PASSWORD)).toEqual(BLOCKED);
  });

  it("user yang terkunci tidak mengunci user lain", async () => {
    for (let i = 0; i < 5; i++) await masuk("surya", "salah");
    expect((await masuk("teman", PASSWORD)).ok).toBe(true);
  });

  it("login yang berhasil menghapus hitungan gagal", async () => {
    for (let putaran = 0; putaran < 2; putaran++) {
      for (let i = 0; i < 4; i++) await masuk("surya", "salah");
      expect((await masuk("surya", PASSWORD)).ok).toBe(true);
    }
  });
});
