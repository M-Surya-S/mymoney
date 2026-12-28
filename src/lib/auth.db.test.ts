import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { users, type UserId } from "@/db/schema";
import { createTestUser, resetDb } from "@/test/db";
import { getCurrentUser, requireAuth } from "./auth";
import { createSessionToken } from "./session-token";

const SECRET = "s".repeat(40);

let surya: UserId;
let token: string | undefined;

// Di luar request Next.js tidak ada cookie, jadi cookies() diganti tiruan.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (token ? { value: token } : undefined) }),
}));

beforeEach(async () => {
  vi.stubEnv("SESSION_SECRET", SECRET);
  await resetDb();
  surya = await createTestUser("surya");
  token = createSessionToken(surya, SECRET).token;
});

// redirect() bekerja dengan melempar error yang `digest`-nya memuat alamat tujuan.
const KE_LOGIN = { digest: expect.stringContaining(";/login?sesi=habis;") };

describe("getCurrentUser dan requireAuth", () => {
  it("mengembalikan user yang tertulis di cookie, bukan user pertama", async () => {
    expect(await requireAuth()).toEqual({ id: surya, isDemo: false });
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
});
