import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { categories, presets, transactions, type UserId } from "@/db/schema";
import { resetDb } from "@/test/db";
import {
  createAccount,
  deleteAccount,
  getAccount,
  getAccountUsage,
  listAccounts,
  setAccountArchived,
  updateAccount,
} from "./accounts";

const bni = { name: "BNI", type: "bank", openingBalance: 100_000, openingDate: "2026-12-01" } as const;
const mandiri = { ...bni, name: "Mandiri", openingBalance: 0 };

async function mustCreate(input: Parameters<typeof createAccount>[1]) {
  const result = await createAccount(userId, input);
  if (!result.ok) throw new Error(result.error);
  return result.id;
}

let userId: UserId;

beforeEach(async () => {
  userId = await resetDb();
});

describe("createAccount", () => {
  it("menyimpan akun baru di urutan paling akhir", async () => {
    await mustCreate(bni);
    const id = await mustCreate(mandiri);
    const rows = await listAccounts(userId);
    expect(rows.map((r) => r.name)).toEqual(["BNI", "Mandiri"]);
    expect((await getAccount(userId, id))?.sortOrder).toBe(2);
  });

  it("menolak nama yang sudah dipakai", async () => {
    await mustCreate(bni);
    expect(await createAccount(userId, bni)).toEqual({
      ok: false,
      field: "name",
      error: "Nama akun sudah dipakai.",
    });
  });
});

describe("updateAccount", () => {
  it("mengubah data akun", async () => {
    const id = await mustCreate(bni);
    const result = await updateAccount(userId, id, { ...bni, name: "BNI Taplus", openingBalance: 5_000 });
    expect(result.ok).toBe(true);
    expect(await getAccount(userId, id)).toMatchObject({ name: "BNI Taplus", openingBalance: 5_000 });
  });

  it("menolak nama milik akun lain dan akun yang tidak ada", async () => {
    await mustCreate(bni);
    const id = await mustCreate(mandiri);
    expect((await updateAccount(userId, id, { ...mandiri, name: "BNI" })).ok).toBe(false);
    expect((await updateAccount(userId, 99_999, bni)).ok).toBe(false);
  });
});

describe("setAccountArchived", () => {
  it("mengarsipkan dan mengaktifkan lagi", async () => {
    const id = await mustCreate(bni);
    await setAccountArchived(userId, id, true);
    expect((await getAccount(userId, id))?.archivedAt).toBeInstanceOf(Date);
    await setAccountArchived(userId, id, false);
    expect((await getAccount(userId, id))?.archivedAt).toBeNull();
  });
});

describe("deleteAccount", () => {
  it("menghapus akun yang belum dipakai", async () => {
    const id = await mustCreate(bni);
    expect(await deleteAccount(userId, id)).toEqual({ ok: true, id });
    expect(await getAccount(userId, id)).toBeNull();
  });

  it("menolak akun yang sudah punya transaksi, termasuk sebagai tujuan transfer", async () => {
    const from = await mustCreate(bni);
    const to = await mustCreate(mandiri);
    await db.insert(transactions).values({
      userId,
      date: "2026-12-18",
      type: "transfer",
      amount: 50_000,
      accountId: from,
      toAccountId: to,
    });

    expect(await getAccountUsage(userId, to)).toEqual({ transactions: 1, presets: 0 });
    const result = await deleteAccount(userId, to);
    expect(result.ok).toBe(false);
    expect(await getAccount(userId, to)).not.toBeNull();
  });

  it("menolak akun yang dipakai tombol cepat", async () => {
    const id = await mustCreate(bni);
    const [{ id: categoryId }] = await db
      .insert(categories)
      .values({ userId, name: "Harian", kind: "expense" })
      .$returningId();
    await db.insert(presets).values({ userId, name: "Tahu", categoryId, accountId: id });

    expect((await deleteAccount(userId, id)).ok).toBe(false);
  });

  it("menolak akun yang tidak ada", async () => {
    expect(await deleteAccount(userId, 99_999)).toEqual({ ok: false, error: "Akun tidak ditemukan." });
  });
});
