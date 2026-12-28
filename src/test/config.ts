// Tes integrasi memakai database terpisah supaya data development aman.
export const TEST_DATABASE_NAME = "mymoney_test";
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? `mysql://root@127.0.0.1:3306/${TEST_DATABASE_NAME}`;

/** Semua tabel data, diurutkan supaya bisa dikosongkan tanpa melanggar foreign key. */
export const TABLES = ["transactions", "presets", "categories", "accounts", "users"] as const;
