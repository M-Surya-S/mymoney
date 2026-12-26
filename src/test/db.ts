import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users, type UserId } from "@/db/schema";

const TABLES = ["transactions", "presets", "categories", "accounts", "users"] as const;

export async function createTestUser(username: string): Promise<UserId> {
  const [{ id }] = await db.insert(users).values({ username }).$returningId();
  return id;
}

/**
 * Kosongkan semua tabel, lalu buat satu user sebagai pemilik data tes.
 * Dipanggil di beforeEach pada tes DB.
 */
export async function resetDb(): Promise<UserId> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SET FOREIGN_KEY_CHECKS = 0`);
    for (const table of TABLES) await tx.execute(sql.raw(`TRUNCATE TABLE \`${table}\``));
    await tx.execute(sql`SET FOREIGN_KEY_CHECKS = 1`);
  });
  return createTestUser("pemilik");
}
