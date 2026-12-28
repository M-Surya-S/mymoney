import { eq } from "drizzle-orm";
import { beforeEach, expect, it } from "vitest";
import { createTestUser, resetDb } from "@/test/db";
import { insertDemoData } from "./demo-data";
import { db } from "./index";
import { accounts, categories, presets, transactions, type UserId } from "./schema";

let pemilik: UserId;
let teman: UserId;

beforeEach(async () => {
  pemilik = await resetDb();
  teman = await createTestUser("teman");
});

async function isi(userId: UserId) {
  return {
    accounts: await db.select().from(accounts).where(eq(accounts.userId, userId)),
    categories: await db.select().from(categories).where(eq(categories.userId, userId)),
    presets: await db.select().from(presets).where(eq(presets.userId, userId)),
    transactions: await db.select().from(transactions).where(eq(transactions.userId, userId)),
  };
}

it("mengisi data satu user tanpa menyentuh user lain", async () => {
  await insertDemoData(db, teman, "2026-12-28");
  const sebelum = await isi(teman);

  await insertDemoData(db, pemilik, "2026-12-28");
  const baru = await isi(pemilik);
  expect({
    accounts: baru.accounts.length,
    categories: baru.categories.length,
    presets: baru.presets.length,
    transactions: baru.transactions.length,
  }).toEqual({ accounts: 7, categories: 8, presets: 4, transactions: 27 });
  expect(await isi(teman)).toEqual(sebelum);
});

// Awal tahun: bulan lalu ada di tahun sebelumnya. Tanggal 1: semua transaksi
// bulan ini jatuh di hari itu, karena tidak boleh ada yang bertanggal besok.
it.each([
  ["2027-01-15", "2026-12-01", "2027-01-09"],
  ["2026-03-01", "2026-02-01", "2026-03-01"],
])("pada %s, transaksinya bertanggal %s sampai %s", async (today, pertama, terakhir) => {
  await insertDemoData(db, pemilik, today);
  const tanggal = (await isi(pemilik)).transactions.map((t) => t.date).sort();
  expect([tanggal[0], tanggal.at(-1)]).toEqual([pertama, terakhir]);
});

it("sisa paylater bukan angka asli yang ada di PRD", async () => {
  await insertDemoData(db, pemilik, "2026-12-28");
  const paylater = (await isi(pemilik)).accounts.filter((a) => a.type === "paylater");
  expect(paylater.map((a) => a.openingBalance)).toEqual([-360_000]);
});
