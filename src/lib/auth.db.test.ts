import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { users, type UserId } from "@/db/schema";
import { createTestUser, resetDb } from "@/test/db";
import { getCurrentUser, requireAuth, startSession } from "./auth";
import { createSessionToken } from "./session-token";

const SECRET = "s".repeat(40);

let surya: UserId;
let token: string | undefined;

// Di luar request Next.js tidak ada cookie, jadi cookies() diganti tiruan.
const setCookie = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (token ? { value: token } : undefined), set: setCookie }),
}));

beforeEach(async () => {
  vi.stubEnv("SESSION_SECRET", SECRET);
  setCookie.mockClear();
  await resetDb();
  surya = await createTestUser("surya");
  token = createSessionToken(surya, SECRET, new Date(Date.now() + 60_000));
});

/** Jadikan user ini demo yang habis `ms` dari sekarang. TIMESTAMP tidak menyimpan milidetik. */
async function setDemoExpiry(ms: number): Promise<Date> {
  const demoExpiresAt = new Date(Math.floor((Date.now() + ms) / 1000) * 1000);
  await db.update(users).set({ demoExpiresAt }).where(eq(users.id, surya));
  return demoExpiresAt;
}

// redirect() bekerja dengan melempar error yang `digest`-nya memuat alamat tujuan.
const KE_LOGIN = { digest: expect.stringContaining(";/login?sesi=habis;") };

describe("getCurrentUser dan requireAuth", () => {
  it("mengembalikan user yang tertulis di cookie, bukan user pertama", async () => {
    expect(await requireAuth()).toEqual({ id: surya, demoExpiresAt: null });
  });

  it("cookie sah milik user yang sudah dihapus dianggap belum login", async () => {
    await db.delete(users).where(eq(users.id, surya));
    expect(await getCurrentUser()).toBeNull();
    await expect(requireAuth()).rejects.toMatchObject(KE_LOGIN);
  });

  it("tanpa cookie diarahkan ke login", async () => {
    token = undefined;
    await expect(requireAuth()).rejects.toMatchObject(KE_LOGIN);
  });

  it("user demo membawa waktu habisnya", async () => {
    const demoExpiresAt = await setDemoExpiry(60_000);
    expect(await requireAuth()).toEqual({ id: surya, demoExpiresAt });
  });

  it("demo yang waktunya habis ditolak walaupun datanya belum dihapus", async () => {
    await setDemoExpiry(-1_000);
    expect(await getCurrentUser()).toBeNull();
    await expect(requireAuth()).rejects.toMatchObject(KE_LOGIN);
  });
});

describe("startSession", () => {
  afterEach(() => vi.useRealTimers());

  it("berlaku 30 hari, atau sampai waktu yang diminta", async () => {
    vi.useFakeTimers({ now: 0, toFake: ["Date"] });
    await startSession(surya);
    await startSession(surya, new Date(5_000));
    const expires = setCookie.mock.calls.map(([, , options]) => options.expires.getTime());
    expect(expires).toEqual([30 * 86_400_000, 5_000]);
  });
});
