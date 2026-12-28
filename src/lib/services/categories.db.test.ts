import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { ADMIN_FEE_SLUG, accounts, categories, presets, transactions, type UserId } from "@/db/schema";
import { resetDb } from "@/test/db";
import {
  createCategory,
  deleteCategory,
  getCategory,
  getCategoryUsage,
  listCategories,
  renameCategory,
  setCategoryArchived,
} from "./categories";

let userId: UserId;

beforeEach(async () => {
  userId = await resetDb();
});

async function mustCreate(name: string, kind: "income" | "expense") {
  const result = await createCategory(userId, { name, kind });
  if (!result.ok) throw new Error(result.error);
  return result.id;
}

describe("categories service", () => {
  it("membuat pos dan mengurutkannya sesuai urutan dibuat", async () => {
    await mustCreate("Harian", "expense");
    await mustCreate("Gaji magang", "income");
    expect((await listCategories(userId)).map((c) => c.name)).toEqual(["Harian", "Gaji magang"]);
  });

  it("nama sama boleh untuk jenis berbeda, tapi tidak untuk jenis yang sama", async () => {
    await mustCreate("Lain-lain", "expense");
    expect((await createCategory(userId, { name: "Lain-lain", kind: "income" })).ok).toBe(true);
    expect(await createCategory(userId, { name: "Lain-lain", kind: "expense" })).toEqual({
      ok: false,
      field: "name",
      error: "Nama pos sudah dipakai.",
    });
  });

  it("mengganti nama tanpa mengubah jenis", async () => {
    const id = await mustCreate("Harian", "expense");
    expect((await renameCategory(userId, id, { name: "Harian & nongkrong" })).ok).toBe(true);
    expect(await getCategory(userId, id)).toMatchObject({ name: "Harian & nongkrong", kind: "expense" });
  });

  it("menolak ganti nama untuk pos yang tidak ada", async () => {
    expect((await renameCategory(userId, 99_999, { name: "X" })).ok).toBe(false);
  });

  it("menghapus pos yang belum dipakai", async () => {
    const id = await mustCreate("Salah ketik", "expense");
    expect(await getCategoryUsage(userId, id)).toEqual({ transactions: 0, presets: 0 });
    expect(await deleteCategory(userId, id)).toEqual({ ok: true, id });
    expect(await getCategory(userId, id)).toBeNull();
  });

  it("menolak menghapus pos yang sudah punya transaksi atau dipakai tombol cepat", async () => {
    const [{ id: accountId }] = await db
      .insert(accounts)
      .values({ userId, name: "Mandiri", type: "bank", openingDate: "2026-12-01" })
      .$returningId();
    const withTx = await mustCreate("Harian", "expense");
    const withPreset = await mustCreate("Motor", "expense");
    await db.insert(transactions).values({
      userId,
      date: "2026-12-18",
      type: "expense",
      amount: 5_000,
      accountId,
      categoryId: withTx,
    });
    await db.insert(presets).values({ userId, name: "Bensin", categoryId: withPreset, accountId });

    expect(await getCategoryUsage(userId, withTx)).toEqual({ transactions: 1, presets: 0 });
    expect((await deleteCategory(userId, withTx)).ok).toBe(false);
    expect((await deleteCategory(userId, withPreset)).ok).toBe(false);
    expect(await getCategory(userId, withTx)).not.toBeNull();
    expect(await getCategory(userId, withPreset)).not.toBeNull();
  });

  it("menolak menghapus pos yang tidak ada", async () => {
    expect(await deleteCategory(userId, 99_999)).toEqual({ ok: false, error: "Pos tidak ditemukan." });
  });

  it("mengarsipkan dan mengaktifkan lagi", async () => {
    const id = await mustCreate("Hobi", "expense");
    await setCategoryArchived(userId, id, true);
    expect((await getCategory(userId, id))?.archivedAt).toBeInstanceOf(Date);
    await setCategoryArchived(userId, id, false);
    expect((await getCategory(userId, id))?.archivedAt).toBeNull();
  });
});

describe("pos sistem (Biaya admin)", () => {
  it("tidak bisa dihapus atau diarsipkan, tapi bisa diganti nama", async () => {
    const [{ id }] = await db
      .insert(categories)
      .values({ userId, name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG })
      .$returningId();

    expect(await deleteCategory(userId, id)).toEqual({
      ok: false,
      error: "Pos ini dipakai otomatis untuk biaya admin transfer, jadi tidak bisa dihapus.",
    });
    await setCategoryArchived(userId, id, true);
    expect((await getCategory(userId, id))?.archivedAt).toBeNull();
    expect((await renameCategory(userId, id, { name: "Admin bank" })).ok).toBe(true);
  });
});
