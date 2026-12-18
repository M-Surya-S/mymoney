import { afterAll } from "vitest";
import { pool } from "@/db";

// Tutup pool koneksi supaya proses tes bisa selesai.
afterAll(async () => {
  await pool.end();
});
