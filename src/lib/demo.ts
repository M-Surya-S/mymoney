import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { insertDemoData } from "@/db/demo-data";
import { accounts, categories, presets, transactions, users, type UserId } from "@/db/schema";
import { todayInWITA } from "./date";
import type { RateLimiter } from "./rate-limiter";

// Tidak ditaruh di services/: fungsi di sana menerima id user yang sedang
// login, sedangkan di sini user-nya baru dibuat atau justru dihapus.

const DEMO_LIFETIME_MS = 12 * 60 * 60_000;

export type DemoResult =
  | { ok: true; userId: UserId; expiresAt: Date }
  | { ok: false; error: string };

/** Buat satu user demo sementara beserta data contohnya. */
export async function createDemo(
  limiter: RateLimiter<"demo">,
  now: Date = new Date(),
): Promise<DemoResult> {
  // Kuota dicatat sebelum menyentuh database.
  const { blocked, retryAfterMs } = limiter.attempt("demo", now.getTime());
  if (blocked) {
    const minutes = Math.ceil(retryAfterMs / 60_000);
    return { ok: false, error: `Demo sedang ramai. Coba lagi dalam ${minutes} menit.` };
  }

  // Kolom TIMESTAMP tidak menyimpan milidetik. Dibulatkan ke bawah di sini
  // supaya cookie dan datanya habis pada waktu yang sama persis.
  const expiresAt = new Date(Math.floor((now.getTime() + DEMO_LIFETIME_MS) / 1000) * 1000);

  // User dan datanya dibuat bersama: kalau pengisian data gagal, user-nya juga
  // batal dibuat.
  const userId = await db.transaction(async (tx) => {
    const username = `demo-${randomBytes(8).toString("hex")}`;
    const [{ id }] = await tx
      .insert(users)
      .values({ username, demoExpiresAt: expiresAt })
      .$returningId();
    await insertDemoData(tx, id, todayInWITA(now));
    return id;
  });
  return { ok: true, userId, expiresAt };
}

/**
 * Hapus semua demo yang waktunya habis beserta datanya, dan kembalikan
 * jumlahnya. Satu-satunya fungsi yang menghapus data lintas user, jadi sengaja
 * tidak menerima id user: yang boleh dihapus ditentukan oleh query-nya sendiri.
 * Pemilik tidak bisa ikut terhapus, karena NULL <= waktu tidak pernah benar.
 *
 * Waktunya dari jam aplikasi, bukan NOW() milik MySQL, karena zona waktu
 * keduanya bisa berbeda.
 */
export async function deleteExpiredDemos(now: Date = new Date()): Promise<number> {
  const isExpired = lte(users.demoExpiresAt, now);
  const expired = await db.select({ id: users.id }).from(users).where(isExpired);

  let deleted = 0;
  for (const { id } of expired) {
    // Satu transaction per demo, supaya kuncinya hanya ditahan sebentar.
    await db.transaction(async (tx) => {
      // FOR UPDATE mengunci user-nya: data baru tidak bisa masuk selama dihapus,
      // dan pembersihan lain yang berjalan bersamaan menunggu, lalu melewatinya.
      const [demo] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, id), isExpired))
        .for("update");
      if (!demo) return;

      // Urutannya mengikuti foreign key: yang merujuk dihapus lebih dulu.
      for (const table of [presets, transactions, categories, accounts]) {
        await tx.delete(table).where(eq(table.userId, demo.id));
      }
      await tx.delete(users).where(eq(users.id, demo.id));
      deleted++;
    });
  }
  return deleted;
}
