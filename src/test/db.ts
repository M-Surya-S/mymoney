import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users, type UserId } from "@/db/schema";
import { TABLES } from "./config";

export async function createTestUser(username: string): Promise<UserId> {
  const [{ id }] = await db.insert(users).values({ username }).$returningId();
  return id;
}

/**
 * Kosongkan semua tabel, lalu buat satu user sebagai pemilik data tes.
 * Dipanggil di beforeEach pada tes DB. Memakai DELETE karena untuk tabel kecil
 * jauh lebih cepat daripada TRUNCATE, yang membuat ulang tabelnya.
 */
export async function resetDb(): Promise<UserId> {
  await db.transaction(async (tx) => {
    for (const table of TABLES) await tx.execute(sql.raw(`DELETE FROM \`${table}\``));
  });
  return createTestUser("pemilik");
}
