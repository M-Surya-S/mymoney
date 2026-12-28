import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { accounts, categories, transactions, type AccountType, type UserId } from "@/db/schema";
import { calculateBalance } from "@/lib/balance";
import { createTestUser, resetDb } from "@/test/db";
import { getAccountBalances, getMonthSummary, getRecentTransactions, summarizeBalances } from "./dashboard";

const TODAY = "2026-12-18";

let userId: UserId;
let bni: number;
let mandiri: number;
let spaylater: number;
let harian: number;
let motor: number;
let gaji: number;
let admin: number;

async function insertAccount(name: string, type: AccountType, openingBalance: number, archived = false) {
  const [{ id }] = await db
    .insert(accounts)
    .values({ userId, name, type, openingBalance, openingDate: "2026-11-01", archivedAt: archived ? new Date() : null })
    .$returningId();
  return id;
}

async function insertCategory(name: string, kind: "income" | "expense") {
  const [{ id }] = await db.insert(categories).values({ userId, name, kind }).$returningId();
  return id;
}

beforeEach(async () => {
  userId = await resetDb();
  bni = await insertAccount("BNI", "bank", 1_000_000);
  mandiri = await insertAccount("Mandiri", "bank", 200_000);
  spaylater = await insertAccount("SPayLater", "paylater", -300_000);
  harian = await insertCategory("Harian", "expense");
  motor = await insertCategory("Motor", "expense");
  gaji = await insertCategory("Gaji", "income");
  admin = await insertCategory("Biaya admin", "expense");

  const [{ id: transferId }] = await db
    .insert(transactions)
    .values({ userId, type: "transfer", amount: 400_000, accountId: bni, toAccountId: mandiri, date: "2026-12-05" })
    .$returningId();

  await db.insert(transactions).values([
    // Bulan lalu: masuk saldo, tidak masuk ringkasan bulan ini.
    { userId, type: "income", amount: 500_000, accountId: bni, categoryId: gaji, date: "2026-11-25" },
    { userId, type: "expense", amount: 70_000, accountId: bni, categoryId: harian, date: "2026-11-30" },
    // Bulan ini.
    { userId, type: "income", amount: 1_500_000, accountId: bni, categoryId: gaji, date: "2026-12-01" },
    { userId, type: "expense", amount: 2_500, accountId: bni, categoryId: admin, parentId: transferId, date: "2026-12-05" },
    { userId, type: "expense", amount: 25_000, accountId: mandiri, categoryId: harian, date: "2026-12-10" },
    { userId, type: "expense", amount: 15_000, accountId: mandiri, categoryId: harian, date: "2026-12-18" },
    { userId, type: "expense", amount: 60_000, accountId: spaylater, categoryId: motor, date: "2026-12-12" },
    { userId, type: "adjustment", amount: -5_000, accountId: mandiri, date: "2026-12-15" },
  ]);
});

it("user tanpa data mendapat ringkasan kosong, walaupun user lain punya data", async () => {
  const empty = await createTestUser("kosong");
  expect(await getAccountBalances(empty)).toEqual([]);
  expect(await getMonthSummary(empty, TODAY)).toEqual({ income: 0, expense: 0, byCategory: [] });
  expect(await getRecentTransactions(empty, 5)).toEqual([]);
});

describe("getAccountBalances", () => {
  it("sama dengan rumus calculateBalance untuk setiap akun", async () => {
    const all = await db.select().from(transactions);
    const balances = await getAccountBalances(userId);
    const byId = new Map(balances.map((b) => [b.id, b.balance]));

    expect(byId.get(bni)).toBe(calculateBalance(bni, 1_000_000, all));
    expect(byId.get(mandiri)).toBe(calculateBalance(mandiri, 200_000, all));
    expect(byId.get(spaylater)).toBe(calculateBalance(spaylater, -300_000, all));

    // Angka konkret supaya rumusnya juga terbaca di tes.
    expect(byId.get(bni)).toBe(1_000_000 + 500_000 - 70_000 + 1_500_000 - 400_000 - 2_500);
    expect(byId.get(mandiri)).toBe(200_000 + 400_000 - 25_000 - 15_000 - 5_000);
    expect(byId.get(spaylater)).toBe(-360_000);
  });

  it("akun diarsipkan hanya ikut kalau saldonya bukan 0", async () => {
    const zero = await insertAccount("Lama", "ewallet", 0, true);
    const leftover = await insertAccount("Sisa", "ewallet", 12_000, true);
    const ids = (await getAccountBalances(userId)).map((b) => b.id);
    expect(ids).not.toContain(zero);
    expect(ids).toContain(leftover);
  });
});

describe("summarizeBalances", () => {
  it("aset = saldo positif, utang = saldo negatif, bersih = aset - utang", () => {
    expect(summarizeBalances([{ balance: 2_000 }, { balance: 500 }, { balance: -800 }])).toEqual({
      assets: 2_500,
      debts: 800,
      netWorth: 1_700,
    });
  });
});

describe("getMonthSummary", () => {
  it("hanya pemasukan dan pengeluaran bulan ini; transfer dan penyesuaian tidak dihitung", async () => {
    const summary = await getMonthSummary(userId, TODAY);
    expect(summary.income).toBe(1_500_000);
    expect(summary.expense).toBe(2_500 + 25_000 + 15_000 + 60_000);
    // Diurutkan dari pengeluaran terbesar.
    expect(summary.byCategory).toEqual([
      { categoryId: motor, name: "Motor", total: 60_000 },
      { categoryId: harian, name: "Harian", total: 40_000 },
      { categoryId: admin, name: "Biaya admin", total: 2_500 },
    ]);
  });
});

describe("getRecentTransactions", () => {
  it("5 transaksi terbaru beserta nama akun dan pos", async () => {
    const recent = await getRecentTransactions(userId, 5);
    expect(recent.map((t) => t.date)).toEqual([
      "2026-12-18",
      "2026-12-15",
      "2026-12-12",
      "2026-12-10",
      "2026-12-05",
    ]);
    expect(recent[0]).toMatchObject({ type: "expense", accountName: "Mandiri", categoryName: "Harian" });
  });

  it("transfer membawa nama akun tujuan", async () => {
    const recent = await getRecentTransactions(userId, 10);
    expect(recent.find((t) => t.type === "transfer")).toMatchObject({
      accountName: "BNI",
      toAccountName: "Mandiri",
      categoryName: null,
    });
  });
});
