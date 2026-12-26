import "server-only";
import { and, asc, count, eq, isNull, max } from "drizzle-orm";
import { db } from "@/db";
import { categories, presets, transactions, type UserId } from "@/db/schema";
import type { CategoryCreateInput, CategoryUpdateInput } from "@/lib/validation/category";
import { isDuplicateKeyError, type ServiceResult } from "./result";

// Pemanggil (Server Action/halaman) wajib cek login dulu dengan requireAuth().

const DUPLICATE_NAME = { ok: false, field: "name", error: "Nama pos sudah dipakai." } as const;

export function listCategories() {
  return db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id));
}

export async function getCategory(id: number) {
  const [row] = await db.select().from(categories).where(eq(categories.id, id));
  return row ?? null;
}

export async function createCategory(
  userId: UserId,
  input: CategoryCreateInput,
): Promise<ServiceResult> {
  try {
    const [{ last }] = await db.select({ last: max(categories.sortOrder) }).from(categories);
    const [{ id }] = await db
      .insert(categories)
      .values({ ...input, userId, sortOrder: (last ?? 0) + 1 })
      .$returningId();
    return { ok: true, id };
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

export async function renameCategory(id: number, input: CategoryUpdateInput): Promise<ServiceResult> {
  if (!(await getCategory(id))) return { ok: false, error: "Pos tidak ditemukan." };
  try {
    await db.update(categories).set({ name: input.name }).where(eq(categories.id, id));
    return { ok: true, id };
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

export async function getCategoryUsage(id: number) {
  const [[tx], [preset]] = await Promise.all([
    db.select({ n: count() }).from(transactions).where(eq(transactions.categoryId, id)),
    db.select({ n: count() }).from(presets).where(eq(presets.categoryId, id)),
  ]);
  return { transactions: tx.n, presets: preset.n };
}

/** Hanya pos yang belum dipakai yang boleh dihapus; selain itu arsipkan. */
export async function deleteCategory(id: number): Promise<ServiceResult> {
  if ((await getCategory(id))?.slug) {
    return {
      ok: false,
      error: "Pos ini dipakai otomatis untuk biaya admin transfer, jadi tidak bisa dihapus.",
    };
  }
  const usage = await getCategoryUsage(id);
  if (usage.transactions > 0) {
    return { ok: false, error: "Pos ini sudah punya transaksi. Arsipkan saja." };
  }
  if (usage.presets > 0) {
    return { ok: false, error: "Pos ini dipakai tombol cepat. Ubah tombol cepatnya dulu." };
  }
  await db.delete(categories).where(eq(categories.id, id));
  return { ok: true, id };
}

/** Pos sistem (punya slug) tidak ikut diarsipkan. */
export async function setCategoryArchived(id: number, archived: boolean): Promise<void> {
  await db
    .update(categories)
    .set({ archivedAt: archived ? new Date() : null })
    .where(and(eq(categories.id, id), isNull(categories.slug)));
}
