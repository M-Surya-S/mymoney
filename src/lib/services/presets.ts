import "server-only";
import { and, asc, eq, isNull, max, sql } from "drizzle-orm";
import { db } from "@/db";
import { accounts, categories, presets, type Preset, type UserId } from "@/db/schema";
import { demoLimitError } from "@/lib/demo-limit";
import type { PresetInput } from "@/lib/validation/preset";
import { isDuplicateKeyError, type ServiceResult } from "./result";

type Failure = Extract<ServiceResult, { ok: false }>;

// Pemanggil (Server Action/halaman) wajib cek login dulu dengan requireAuth(),
// lalu meneruskan id user-nya. Preset, akun, dan pos milik user lain dianggap
// tidak ada.

/** Baris dengan id itu, hanya kalau milik user ini. */
const owned = (userId: UserId, id: number) => and(eq(presets.userId, userId), eq(presets.id, id));

/**
 * Preset untuk tombol cepat. Jenis transaksi (pemasukan/pengeluaran) ikut
 * pos-nya. Preset yang akun atau pos-nya diarsipkan tidak ditampilkan,
 * karena transaksi baru tidak boleh memakai akun/pos yang diarsipkan.
 */
export function listQuickPresets(userId: UserId) {
  return db
    .select({
      id: presets.id,
      name: presets.name,
      kind: categories.kind,
      categoryId: presets.categoryId,
      accountId: presets.accountId,
      amount: presets.amount,
    })
    .from(presets)
    .innerJoin(categories, eq(categories.id, presets.categoryId))
    .innerJoin(accounts, eq(accounts.id, presets.accountId))
    .where(
      and(
        eq(presets.userId, userId),
        isNull(categories.archivedAt),
        isNull(accounts.archivedAt),
      ),
    )
    .orderBy(asc(presets.sortOrder), asc(presets.id));
}

export type QuickPreset = Awaited<ReturnType<typeof listQuickPresets>>[number];

// ---------- Kelola preset (Pengaturan) ----------

const DUPLICATE_NAME: Failure = { ok: false, field: "name", error: "Nama preset sudah dipakai." };
const NOT_FOUND: Failure = { ok: false, error: "Preset tidak ditemukan." };

/** Semua preset untuk halaman Pengaturan, beserta nama pos/akun dan status arsipnya. */
export function listPresets(userId: UserId) {
  return db
    .select({
      id: presets.id,
      name: presets.name,
      amount: presets.amount,
      categoryName: categories.name,
      categoryKind: categories.kind,
      categoryArchived: sql<boolean>`${categories.archivedAt} IS NOT NULL`.mapWith(Boolean),
      accountName: accounts.name,
      accountArchived: sql<boolean>`${accounts.archivedAt} IS NOT NULL`.mapWith(Boolean),
    })
    .from(presets)
    .innerJoin(categories, eq(categories.id, presets.categoryId))
    .innerJoin(accounts, eq(accounts.id, presets.accountId))
    .where(eq(presets.userId, userId))
    .orderBy(asc(presets.sortOrder), asc(presets.id));
}

export async function getPreset(userId: UserId, id: number): Promise<Preset | null> {
  const [row] = await db.select().from(presets).where(owned(userId, id));
  return row ?? null;
}

/**
 * Pos dan akun harus ada dan tidak diarsipkan. Saat mengubah preset, pos/akun
 * lama yang sudah diarsipkan tetap boleh dipertahankan.
 */
async function validate(
  userId: UserId,
  input: PresetInput,
  current?: Preset,
): Promise<Failure | null> {
  const [[category], [account]] = await Promise.all([
    db
      .select()
      .from(categories)
      .where(and(eq(categories.userId, userId), eq(categories.id, input.categoryId))),
    db
      .select()
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.id, input.accountId))),
  ]);
  if (!category || (category.archivedAt && category.id !== current?.categoryId)) {
    return { ok: false, field: "categoryId", error: "Pos tidak ditemukan atau sudah diarsipkan." };
  }
  if (!account || (account.archivedAt && account.id !== current?.accountId)) {
    return { ok: false, field: "accountId", error: "Akun tidak ditemukan atau sudah diarsipkan." };
  }
  return null;
}

export async function createPreset(userId: UserId, input: PresetInput): Promise<ServiceResult> {
  const error = await validate(userId, input);
  if (error) return error;
  try {
    return await db.transaction(async (tx): Promise<ServiceResult> => {
      const full = await demoLimitError(tx, userId, "presets");
      if (full) return full;

      const [{ last }] = await tx
        .select({ last: max(presets.sortOrder) })
        .from(presets)
        .where(eq(presets.userId, userId));
      const [{ id }] = await tx
        .insert(presets)
        .values({ ...input, userId, sortOrder: (last ?? 0) + 1 })
        .$returningId();
      return { ok: true, id };
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

export async function updatePreset(
  userId: UserId,
  id: number,
  input: PresetInput,
): Promise<ServiceResult> {
  const current = await getPreset(userId, id);
  if (!current) return NOT_FOUND;
  const error = await validate(userId, input, current);
  if (error) return error;
  try {
    await db.update(presets).set(input).where(owned(userId, id));
    return { ok: true, id };
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

/** Preset tidak dirujuk tabel lain, jadi selalu boleh dihapus. */
export async function deletePreset(userId: UserId, id: number): Promise<ServiceResult> {
  const [result] = await db.delete(presets).where(owned(userId, id));
  if (result.affectedRows === 0) return NOT_FOUND;
  return { ok: true, id };
}

/**
 * Pindahkan preset satu langkah ke atas/bawah. Urutan semua preset user ini ditulis
 * ulang menjadi 1, 2, 3, … supaya sort_order yang sama (misalnya 0) tidak
 * membuat pertukaran tanpa efek.
 */
export async function movePreset(
  userId: UserId,
  id: number,
  direction: "up" | "down",
): Promise<void> {
  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: presets.id })
      .from(presets)
      .where(eq(presets.userId, userId))
      .orderBy(asc(presets.sortOrder), asc(presets.id));
    const from = rows.findIndex((r) => r.id === id);
    const to = direction === "up" ? from - 1 : from + 1;
    if (from === -1 || to < 0 || to >= rows.length) return;

    [rows[from], rows[to]] = [rows[to], rows[from]];
    for (const [i, row] of rows.entries()) {
      await tx.update(presets).set({ sortOrder: i + 1 }).where(owned(userId, row.id));
    }
  });
}
