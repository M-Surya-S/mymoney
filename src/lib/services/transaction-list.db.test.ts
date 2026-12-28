import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { accounts, categories, transactions, type UserId } from "@/db/schema";
import type { HistoryFilters } from "@/lib/validation/history";
import { resetDb } from "@/test/db";
import { getTransactionDetail, listTransactions } from "./transaction-list";

let userId: UserId;
let bni: number;
let mandiri: number;
let harian: number;
let gaji: number;

const noFilter: HistoryFilters = { month: "2026-12", accountId: null, categoryId: null, type: null };
const notes = (rows: { note: string | null }[]) => rows.map((r) => r.note);

beforeEach(async () => {
  userId = await resetDb();
  const ids = await db
    .insert(accounts)
    .values([
      { userId, name: "BNI", type: "bank", openingDate: "2026-11-01" },
      { userId, name: "Mandiri", type: "bank", openingDate: "2026-11-01" },
    ])
    .$returningId();
  [bni, mandiri] = ids.map((r) => r.id);
  const cats = await db
    .insert(categories)
    .values([
      { userId, name: "Harian", kind: "expense" },
      { userId, name: "Gaji", kind: "income" },
    ])
    .$returningId();
  [harian, gaji] = cats.map((r) => r.id);

  await db.insert(transactions).values([
    { userId, type: "expense", amount: 10_000, accountId: bni, categoryId: harian, date: "2026-11-30", note: "nov" },
    { userId, type: "income", amount: 500_000, accountId: bni, categoryId: gaji, date: "2026-12-01", note: "gaji" },
    { userId, type: "expense", amount: 25_000, accountId: mandiri, categoryId: harian, date: "2026-12-10", note: "makan" },
    { userId, type: "transfer", amount: 100_000, accountId: bni, toAccountId: mandiri, date: "2026-12-12", note: "tf" },
    { userId, type: "expense", amount: 5_000, accountId: bni, categoryId: harian, date: "2026-12-12", note: "parkir" },
  ]);
});

describe("listTransactions", () => {
  it("hanya bulan yang dipilih, terbaru di atas (tanggal lalu id)", async () => {
    expect(notes(await listTransactions(userId, noFilter))).toEqual(["parkir", "tf", "makan", "gaji"]);
    expect(notes(await listTransactions(userId, { ...noFilter, month: "2026-11" }))).toEqual(["nov"]);
  });

  it("filter akun mencakup transfer masuk ke akun itu", async () => {
    expect(notes(await listTransactions(userId, { ...noFilter, accountId: mandiri }))).toEqual(["tf", "makan"]);
  });

  it("filter pos dan jenis", async () => {
    expect(notes(await listTransactions(userId, { ...noFilter, categoryId: harian }))).toEqual(["parkir", "makan"]);
    expect(notes(await listTransactions(userId, { ...noFilter, type: "transfer" }))).toEqual(["tf"]);
  });

  it("filter digabung (DAN)", async () => {
    expect(
      notes(await listTransactions(userId, { ...noFilter, accountId: bni, categoryId: harian, type: "expense" })),
    ).toEqual(["parkir"]);
  });

  it("baris membawa nama akun tujuan dan pos", async () => {
    const [, tf] = await listTransactions(userId, noFilter);
    expect(tf).toMatchObject({ accountName: "BNI", toAccountName: "Mandiri", categoryName: null });
  });
});

describe("getTransactionDetail", () => {
  it("transfer membawa biaya admin tertautnya; biaya admin membawa id transfernya", async () => {
    const [{ id: transferId }] = await db
      .insert(transactions)
      .values({ userId, type: "transfer", amount: 50_000, accountId: bni, toAccountId: mandiri, date: "2026-12-15" })
      .$returningId();
    const [{ id: feeId }] = await db
      .insert(transactions)
      .values({
        userId,
        type: "expense",
        amount: 2_500,
        accountId: bni,
        categoryId: harian,
        parentId: transferId,
        date: "2026-12-15",
      })
      .$returningId();

    const transfer = await getTransactionDetail(userId, transferId);
    expect(transfer?.tx).toMatchObject({ id: transferId, toAccountName: "Mandiri" });
    expect(transfer?.fee).toMatchObject({ id: feeId, amount: 2_500 });

    const fee = await getTransactionDetail(userId, feeId);
    expect(fee?.tx).toMatchObject({ id: feeId, parentId: transferId });
    expect(fee?.fee).toBeNull();
  });

  it("null kalau tidak ada", async () => {
    expect(await getTransactionDetail(userId, 99_999)).toBeNull();
  });
});
