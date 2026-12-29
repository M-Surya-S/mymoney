import "server-only";
import { count, eq } from "drizzle-orm";
import type { db } from "@/db";
import { accounts, categories, presets, transactions, users, type UserId } from "@/db/schema";

// Siapa pun bisa membuat demo, jadi isinya dibatasi supaya disk server tidak penuh.
const LIMITS = {
  accounts: { table: accounts, max: 50 },
  categories: { table: categories, max: 50 },
  presets: { table: presets, max: 50 },
  transactions: { table: transactions, max: 500 },
} as const;

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Error kalau menambah `adding` baris membuat demo ini melewati batasnya, atau
 * null kalau masih boleh. User tetap tidak dibatasi.
 *
 * Wajib menjadi query pertama di database transaction yang menyimpan datanya.
 * FOR UPDATE mengunci baris user sampai transaction itu selesai, jadi permintaan
 * serentak mengantre. Kalau ada SELECT biasa sebelumnya, MySQL terus memakai
 * jumlah baris dari saat SELECT itu, dan batasnya bisa terlewati. Kunci yang
 * sama mencegah data baru masuk saat demo ini sedang dihapus.
 */
export async function demoLimitError(
  tx: Tx,
  userId: UserId,
  kind: keyof typeof LIMITS,
  adding = 1,
): Promise<{ ok: false; error: string } | null> {
  const [user] = await tx
    .select({ demoExpiresAt: users.demoExpiresAt })
    .from(users)
    .where(eq(users.id, userId))
    .for("update");
  if (!user?.demoExpiresAt) return null;

  const { table, max } = LIMITS[kind];
  const [{ n }] = await tx.select({ n: count() }).from(table).where(eq(table.userId, userId));
  if (n + adding <= max) return null;
  return { ok: false, error: "Batas data demo tercapai. Hapus sebagian untuk menambah lagi." };
}
