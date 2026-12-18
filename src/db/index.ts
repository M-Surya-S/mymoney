import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL belum diisi. Salin .env.example ke .env.local.");
  }
  return mysql.createPool({ uri: url, timezone: "+08:00", connectionLimit: 10 });
}

// Saat `next dev`, modul dimuat ulang setiap kode berubah. Pool disimpan di
// globalThis supaya tidak membuat koneksi baru terus-menerus.
const globalForDb = globalThis as unknown as { mysqlPool?: mysql.Pool };

export const pool = globalForDb.mysqlPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.mysqlPool = pool;

export const db = drizzle({ client: pool, schema, mode: "default" });
