// Dijalankan sekali sebelum tes DB: buat database tes, jalankan migrasi, lalu
// kosongkan tabelnya.
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";
import { TABLES, TEST_DATABASE_NAME, TEST_DATABASE_URL } from "./config";

export default async function setup() {
  const serverUrl = new URL(TEST_DATABASE_URL);
  serverUrl.pathname = "/";
  const admin = await mysql.createConnection(serverUrl.toString());
  try {
    await admin.query(
      `CREATE DATABASE IF NOT EXISTS \`${TEST_DATABASE_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
    );
  } catch (err) {
    throw new Error(
      `Tidak bisa terhubung ke MySQL untuk tes. Sudah menjalankan \`npm run db:up\`?\n${err}`,
    );
  } finally {
    await admin.end();
  }

  const connection = await mysql.createConnection(TEST_DATABASE_URL);
  try {
    await migrate(drizzle({ client: connection }), { migrationsFolder: "./drizzle" });

    // resetDb() memakai DELETE, yang tidak mengembalikan AUTO_INCREMENT ke 1.
    // Tanpa TRUNCATE di sini, id terus naik di setiap "npm test" sampai
    // menyentuh 99_999, id yang dipakai tes sebagai "tidak ada".
    await connection.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const table of TABLES) await connection.query(`TRUNCATE TABLE \`${table}\``);
  } finally {
    await connection.end();
  }
}
