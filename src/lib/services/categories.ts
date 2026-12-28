import "server-only";
import { and, asc, count, eq, isNull, max } from "drizzle-orm";
import { db } from "@/db";
import { categories, presets, transactions, type UserId } from "@/db/schema";
import { demoLimitError } from "@/lib/demo-limit";
import type { CategoryCreateInput, CategoryUpdateInput } from "@/lib/validation/category";
import { isDuplicateKeyError, type ServiceResult } from "./result";

// Pemanggil (Server Action/halaman) wajib cek login dulu dengan requireAuth(),
// lalu meneruskan id user-nya. Pos milik user lain dianggap tidak ada.

const DUPLICATE_NAME = { ok: false, field: "name", error: "Nama pos sudah dipakai." } as const;
const NOT_FOUND = { ok: false, error: "Pos tidak ditemukan." } as const;

/** Baris dengan id itu, hanya kalau milik user ini. */
const owned = (userId: UserId, id: number) =>
  and(eq(categories.userId, userId), eq(categories.id, id));

export function listCategories(userId: UserId) {
  return db
    .select()
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(asc(categories.sortOrder), asc(categories.id));
}

export async function getCategory(userId: UserId, id: number) {
  const [row] = await db.select().from(categories).where(owned(userId, id));
  return row ?? null;
}

export async function createCategory(
  userId: UserId,
  input: CategoryCreateInput,
): Promise<ServiceResult> {
  try {
    return await db.transaction(async (tx): Promise<ServiceResult> => {
      const full = await demoLimitError(tx, userId, "categories");
      if (full) return full;

      const [{ last }] = await tx
        .select({ last: max(categories.sortOrder) })
        .from(categories)
        .where(eq(categories.userId, userId));
      const [{ id }] = await tx
        .insert(categories)
        .values({ ...input, userId, sortOrder: (last ?? 0) + 1 })
        .$returningId();
      return { ok: true, id };
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

export async function renameCategory(
  userId: UserId,
  id: number,
  input: CategoryUpdateInput,
): Promise<ServiceResult> {
  if (!(await getCategory(userId, id))) return NOT_FOUND;
  try {
    await db.update(categories).set({ name: input.name }).where(owned(userId, id));
    return { ok: true, id };
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

export async function getCategoryUsage(userId: UserId, id: number) {
  const [[tx], [preset]] = await Promise.all([
    db
      .select({ n: count() })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.categoryId, id))),
    db
      .select({ n: count() })
      .from(presets)
      .where(and(eq(presets.userId, userId), eq(presets.categoryId, id))),
  ]);
  return { transactions: tx.n, presets: preset.n };
}

/** Hanya pos yang belum dipakai yang boleh dihapus; selain itu arsipkan. */
export async function deleteCategory(userId: UserId, id: number): Promise<ServiceResult> {
  if ((await getCategory(userId, id))?.slug) {
    return {
      ok: false,
      error: "Pos ini dipakai otomatis untuk biaya admin transfer, jadi tidak bisa dihapus.",
    };
  }
  const usage = await getCategoryUsage(userId, id);
  if (usage.transactions > 0) {
    return { ok: false, error: "Pos ini sudah punya transaksi. Arsipkan saja." };
  }
  if (usage.presets > 0) {
    return { ok: false, error: "Pos ini dipakai tombol cepat. Ubah tombol cepatnya dulu." };
  }
  const [result] = await db.delete(categories).where(owned(userId, id));
  if (result.affectedRows === 0) return NOT_FOUND;
  return { ok: true, id };
}

/** Pos sistem (punya slug) tidak ikut diarsipkan. */
export async function setCategoryArchived(
  userId: UserId,
  id: number,
  archived: boolean,
): Promise<void> {
  await db
    .update(categories)
    .set({ archivedAt: archived ? new Date() : null })
    .where(and(owned(userId, id), isNull(categories.slug)));
}
