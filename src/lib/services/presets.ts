import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { accounts, categories, presets } from "@/db/schema";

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
