import { sql } from "drizzle-orm";
import { db } from "@/db";

const TABLES = ["transactions", "presets", "categories", "accounts"] as const;

/** Kosongkan semua tabel. Dipanggil di beforeEach pada tes DB. */
export async function resetDb() {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SET FOREIGN_KEY_CHECKS = 0`);
    for (const table of TABLES) await tx.execute(sql.raw(`TRUNCATE TABLE \`${table}\``));
    await tx.execute(sql`SET FOREIGN_KEY_CHECKS = 1`);
  });
}
