// Menguji file SQL di drizzle/ pada database sendiri. mymoney_test tidak bisa
// dipakai karena skemanya sudah versi terbaru.
import { readFileSync } from "node:fs";
import mysql, { type RowDataPacket } from "mysql2/promise";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { TEST_DATABASE_NAME, TEST_DATABASE_URL } from "@/test/config";

// Puluhan ALTER TABLE per tes butuh 3 sampai 4 detik di MySQL development,
// terlalu dekat dengan batas bawaan Vitest (5 detik).
vi.setConfig({ testTimeout: 30_000 });

const DATABASE = `${TEST_DATABASE_NAME}_migrasi`;
const TAGS: string[] = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")).entries.map(
  (e: { tag: string }) => e.tag,
);

let conn: mysql.Connection;

/** Jalankan file migrasi satu per satu, seperti `npm run db:migrate`. */
async function apply(tags: string[]) {
  for (const tag of tags) {
    const statements = readFileSync(`drizzle/${tag}.sql`, "utf8").split("--> statement-breakpoint");
    for (const statement of statements) await conn.query(statement);
  }
}

const rows = async (query: string) => (await conn.query<RowDataPacket[]>(query))[0];

beforeAll(async () => {
  const serverUrl = new URL(TEST_DATABASE_URL);
  serverUrl.pathname = "/";
  conn = await mysql.createConnection(serverUrl.toString());
});

beforeEach(async () => {
  await conn.query(`DROP DATABASE IF EXISTS \`${DATABASE}\``);
  await conn.query(`CREATE DATABASE \`${DATABASE}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  await conn.query(`USE \`${DATABASE}\``);
});

afterAll(async () => {
  await conn.query(`DROP DATABASE IF EXISTS \`${DATABASE}\``);
  await conn.end();
});

it("instalasi baru: berisi satu user, yaitu pemilik tanpa password", async () => {
  await apply(TAGS);
  expect(await rows("SELECT username, password_hash, demo_expires_at FROM users")).toEqual([
    { username: "pemilik", password_hash: null, demo_expires_at: null },
  ]);
});

/** Semua jenis baris yang bisa ada sebelum tabel users dibuat. */
async function isiDataLama() {
  await conn.query(`INSERT INTO accounts (id, name, type, opening_balance, opening_date, sort_order, archived_at) VALUES
    (1, 'BNI', 'bank', 500000, '2026-11-01', 1, NULL),
    (4, 'ShopeePay Later', 'paylater', -282000, '2026-11-01', 2, '2026-11-20 08:00:00')`);
  await conn.query(`INSERT INTO categories (id, name, kind, sort_order, archived_at, slug) VALUES
    (1, 'Gaji', 'income', 1, NULL, NULL),
    (2, 'Harian', 'expense', 2, NULL, NULL),
    (3, 'Biaya admin', 'expense', 3, NULL, 'admin_fee')`);
  await conn.query(`INSERT INTO presets (id, name, category_id, account_id, amount, sort_order) VALUES
    (1, 'Tahu', 2, 1, NULL, 1)`);
  await conn.query(`INSERT INTO transactions
    (id, date, type, amount, account_id, to_account_id, category_id, note, parent_id, created_at, updated_at) VALUES
    (1, '2026-11-02', 'income', 3500000, 1, NULL, 1, 'Gaji', NULL, '2026-11-02 09:00:00', '2026-11-03 10:00:00'),
    (2, '2026-11-05', 'transfer', 141000, 1, 4, NULL, NULL, NULL, '2026-11-05 09:00:00', '2026-11-05 09:00:00'),
    (3, '2026-11-05', 'expense', 2500, 1, NULL, 3, 'Biaya admin', 2, '2026-11-05 09:00:00', '2026-11-05 09:00:00'),
    (7, '2026-11-09', 'adjustment', -7000, 1, NULL, NULL, NULL, NULL, '2026-11-09 09:00:00', '2026-11-09 09:00:00')`);
}

it("data lama utuh dan menjadi milik pemilik", async () => {
  await apply(TAGS.slice(0, 2)); // skema sebelum ada user
  await isiDataLama();
  const tables = ["accounts", "categories", "presets", "transactions"];
  const before = await Promise.all(tables.map((t) => rows(`SELECT * FROM ${t} ORDER BY id`)));

  await apply(TAGS.slice(2, 4)); // 0002 dan 0003

  const [{ id: ownerId }] = await rows("SELECT id FROM users WHERE username = 'pemilik'");
  for (const [i, table] of tables.entries()) {
    expect(await rows(`SELECT * FROM ${table} ORDER BY id`)).toEqual(
      before[i].map((row) => ({ ...row, user_id: ownerId })),
    );
  }
});
