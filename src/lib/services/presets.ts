import "server-only";
import { and, asc, eq, isNull, max, sql } from "drizzle-orm";
import { db } from "@/db";
import { accounts, categories, presets, type Preset, type UserId } from "@/db/schema";
import type { PresetInput } from "@/lib/validation/preset";
import { isDuplicateKeyError, type ServiceResult } from "./result";

type Failure = Extract<ServiceResult, { ok: false }>;

// Pemanggil (halaman) wajib cek login dulu dengan requireAuth().

/**
 * Preset untuk tombol cepat. Jenis transaksi (pemasukan/pengeluaran) ikut
 * pos-nya. Preset yang akun atau pos-nya diarsipkan tidak ditampilkan,
 * karena transaksi baru tidak boleh memakai akun/pos yang diarsipkan.
 */
export function listQuickPresets() {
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
    .where(and(isNull(categories.archivedAt), isNull(accounts.archivedAt)))
    .orderBy(asc(presets.sortOrder), asc(presets.id));
}

export type QuickPreset = Awaited<ReturnType<typeof listQuickPresets>>[number];

// ---------- Kelola preset (Pengaturan) ----------

const DUPLICATE_NAME: Failure = { ok: false, field: "name", error: "Nama preset sudah dipakai." };
const NOT_FOUND: Failure = { ok: false, error: "Preset tidak ditemukan." };

/** Semua preset untuk halaman Pengaturan, beserta nama pos/akun dan status arsipnya. */
export function listPresets() {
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
    .orderBy(asc(presets.sortOrder), asc(presets.id));
}

export async function getPreset(id: number): Promise<Preset | null> {
  const [row] = await db.select().from(presets).where(eq(presets.id, id));
  return row ?? null;
}

/**
 * Pos dan akun harus ada dan tidak diarsipkan. Saat mengubah preset, pos/akun
 * lama yang sudah diarsipkan tetap boleh dipertahankan.
 */
async function validate(input: PresetInput, current?: Preset): Promise<Failure | null> {
  const [[category], [account]] = await Promise.all([
    db.select().from(categories).where(eq(categories.id, input.categoryId)),
    db.select().from(accounts).where(eq(accounts.id, input.accountId)),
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
  const error = await validate(input);
  if (error) return error;
  try {
    const [{ last }] = await db.select({ last: max(presets.sortOrder) }).from(presets);
    const [{ id }] = await db
      .insert(presets)
      .values({ ...input, userId, sortOrder: (last ?? 0) + 1 })
      .$returningId();
    return { ok: true, id };
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

export async function updatePreset(id: number, input: PresetInput): Promise<ServiceResult> {
  const current = await getPreset(id);
  if (!current) return NOT_FOUND;
  const error = await validate(input, current);
  if (error) return error;
  try {
    await db.update(presets).set(input).where(eq(presets.id, id));
    return { ok: true, id };
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

/** Preset tidak dirujuk tabel lain, jadi selalu boleh dihapus. */
export async function deletePreset(id: number): Promise<ServiceResult> {
  const [result] = await db.delete(presets).where(eq(presets.id, id));
  if (result.affectedRows === 0) return NOT_FOUND;
  return { ok: true, id };
}

/**
 * Pindahkan preset satu langkah ke atas/bawah. Urutan semua preset ditulis
 * ulang menjadi 1, 2, 3, … supaya sort_order yang sama (misalnya 0) tidak
 * membuat pertukaran tanpa efek.
 */
export async function movePreset(id: number, direction: "up" | "down"): Promise<void> {
  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: presets.id })
      .from(presets)
      .orderBy(asc(presets.sortOrder), asc(presets.id));
    const from = rows.findIndex((r) => r.id === id);
    const to = direction === "up" ? from - 1 : from + 1;
    if (from === -1 || to < 0 || to >= rows.length) return;

    [rows[from], rows[to]] = [rows[to], rows[from]];
    for (const [i, row] of rows.entries()) {
      await tx.update(presets).set({ sortOrder: i + 1 }).where(eq(presets.id, row.id));
    }
  });
}
