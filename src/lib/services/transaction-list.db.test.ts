import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { accounts, categories, transactions } from "@/db/schema";
import type { HistoryFilters } from "@/lib/validation/history";
import { resetDb } from "@/test/db";
import { listTransactions } from "./transaction-list";

let bni: number;
let mandiri: number;
let harian: number;
let gaji: number;

const noFilter: HistoryFilters = { month: "2026-12", accountId: null, categoryId: null, type: null };
const notes = (rows: { note: string | null }[]) => rows.map((r) => r.note);

beforeEach(async () => {
  await resetDb();
  const ids = await db
    .insert(accounts)
    .values([
      { name: "BNI", type: "bank", openingDate: "2026-11-01" },
      { name: "Mandiri", type: "bank", openingDate: "2026-11-01" },
    ])
    .$returningId();
  [bni, mandiri] = ids.map((r) => r.id);
  const cats = await db
    .insert(categories)
    .values([
      { name: "Harian", kind: "expense" },
      { name: "Gaji", kind: "income" },
    ])
    .$returningId();
  [harian, gaji] = cats.map((r) => r.id);

  await db.insert(transactions).values([
    { type: "expense", amount: 10_000, accountId: bni, categoryId: harian, date: "2026-11-30", note: "nov" },
    { type: "income", amount: 500_000, accountId: bni, categoryId: gaji, date: "2026-12-01", note: "gaji" },
    { type: "expense", amount: 25_000, accountId: mandiri, categoryId: harian, date: "2026-12-10", note: "makan" },
    { type: "transfer", amount: 100_000, accountId: bni, toAccountId: mandiri, date: "2026-12-12", note: "tf" },
    { type: "expense", amount: 5_000, accountId: bni, categoryId: harian, date: "2026-12-12", note: "parkir" },
  ]);
});

describe("listTransactions", () => {
  it("hanya bulan yang dipilih, terbaru di atas (tanggal lalu id)", async () => {
    expect(notes(await listTransactions(noFilter))).toEqual(["parkir", "tf", "makan", "gaji"]);
    expect(notes(await listTransactions({ ...noFilter, month: "2026-11" }))).toEqual(["nov"]);
  });

  it("filter akun mencakup transfer masuk ke akun itu", async () => {
    expect(notes(await listTransactions({ ...noFilter, accountId: mandiri }))).toEqual(["tf", "makan"]);
  });

  it("filter pos dan jenis", async () => {
    expect(notes(await listTransactions({ ...noFilter, categoryId: harian }))).toEqual(["parkir", "makan"]);
    expect(notes(await listTransactions({ ...noFilter, type: "transfer" }))).toEqual(["tf"]);
  });

  it("filter digabung (DAN)", async () => {
    expect(
      notes(await listTransactions({ ...noFilter, accountId: bni, categoryId: harian, type: "expense" })),
    ).toEqual(["parkir"]);
  });

  it("baris membawa nama akun tujuan dan pos", async () => {
    const [, tf] = await listTransactions(noFilter);
    expect(tf).toMatchObject({ accountName: "BNI", toAccountName: "Mandiri", categoryName: null });
  });
});
