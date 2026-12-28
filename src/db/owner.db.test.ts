import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { users, type UserId } from "@/db/schema";
import { createTestUser, resetDb } from "@/test/db";
import { getOwnerId, setOwnerLogin } from "./owner";

const BESOK = new Date(Date.now() + 86_400_000);

beforeEach(async () => {
  await resetDb();
});

describe("getOwnerId", () => {
  it("memilih user tetap, bukan user demo, walaupun id demo lebih kecil", async () => {
    await db.delete(users);
    await db.insert(users).values({ username: "demo-a", demoExpiresAt: BESOK });
    const owner = await createTestUser("pemilik");
    expect(await getOwnerId(db)).toBe(owner);
  });

  it("error yang jelas kalau belum ada user tetap", async () => {
    await db.delete(users);
    await expect(getOwnerId(db)).rejects.toThrow("User pemilik tidak ditemukan di tabel users.");
  });
});

it("setOwnerLogin mengganti username dan password pemilik saja", async () => {
  await createTestUser("teman");
  await setOwnerLogin(db, { username: "surya", passwordHash: "hash-baru" });
  const rows = await db
    .select({ username: users.username, hash: users.passwordHash })
    .from(users)
    .orderBy(users.id);
  expect(rows).toEqual([
    { username: "surya", hash: "hash-baru" },
    { username: "teman", hash: null },
  ]);
});

it("username tidak boleh kembar", async () => {
  await expect(createTestUser("pemilik")).rejects.toMatchObject({ cause: { code: "ER_DUP_ENTRY" } });
});

it("user demo tidak boleh punya password", async () => {
  await expect(
    db.insert(users).values({ username: "demo-a", demoExpiresAt: BESOK, passwordHash: "x" }),
  ).rejects.toMatchObject({ cause: { code: "ER_CHECK_CONSTRAINT_VIOLATED" } });
});

it("angka biasa bukan UserId (diperiksa TypeScript)", () => {
  // @ts-expect-error id dari URL atau form tidak boleh dipakai sebagai UserId
  const dariUrl: UserId = 1;
  expect(dariUrl).toBe(1);
});
