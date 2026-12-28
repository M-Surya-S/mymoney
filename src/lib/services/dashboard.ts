import "server-only";
import { and, asc, desc, eq, gte, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { accounts, categories, transactions, type UserId } from "@/db/schema";
import { monthRange } from "@/lib/date";

// Pemanggil (halaman) wajib cek login dulu dengan requireAuth(), lalu
// meneruskan id user-nya.

// SUM di MySQL menghasilkan DECIMAL yang dikirim mysql2 sebagai teks,
// jadi diubah ke number. Nominal rupiah bulat aman di number.
const toNumber = (value: string | number | null) => Number(value ?? 0);

/**
 * Saldo setiap akun, dihitung di database (tidak disimpan):
 * opening_balance + pemasukan − pengeluaran − transfer keluar + transfer masuk + adjustment.
 * Rumusnya sama dengan calculateBalance() di src/lib/balance.ts.
 * Akun diarsipkan hanya ikut kalau saldonya bukan 0.
 */
export async function getAccountBalances(userId: UserId) {
  const [rows, outgoing, incoming] = await Promise.all([
    db
      .select()
      .from(accounts)
      .where(eq(accounts.userId, userId))
      .orderBy(asc(accounts.sortOrder), asc(accounts.id)),
    // Perubahan saldo dari sisi akun_id (akun utama transaksi).
    db
      .select({
        accountId: transactions.accountId,
        delta: sql<string>`SUM(CASE
          WHEN ${transactions.type} IN ('income', 'adjustment') THEN ${transactions.amount}
          ELSE -${transactions.amount}
        END)`,
      })
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .groupBy(transactions.accountId),
    // Transfer masuk ke to_account_id.
    db
      .select({ accountId: transactions.toAccountId, total: sql<string>`SUM(${transactions.amount})` })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.type, "transfer")))
      .groupBy(transactions.toAccountId),
  ]);

  const out = new Map(outgoing.map((r) => [r.accountId, toNumber(r.delta)]));
  const inc = new Map(incoming.map((r) => [r.accountId, toNumber(r.total)]));

  return rows
    .map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      archived: a.archivedAt !== null,
      balance: a.openingBalance + (out.get(a.id) ?? 0) + (inc.get(a.id) ?? 0),
    }))
    .filter((a) => !a.archived || a.balance !== 0);
}

/** Aset = jumlah saldo positif, utang = jumlah saldo negatif (paylater), bersih = aset − utang. */
export function summarizeBalances(balances: readonly { balance: number }[]) {
  let assets = 0;
  let debts = 0;
  for (const { balance } of balances) {
    if (balance >= 0) assets += balance;
    else debts += -balance;
  }
  return { assets, debts, netWorth: assets - debts };
}

/**
 * Pemasukan dan pengeluaran pada bulan dari `today`, plus pengeluaran per pos.
 * Transfer dan penyesuaian saldo bukan pemasukan/pengeluaran, jadi tidak dihitung.
 * Biaya admin transfer adalah pengeluaran biasa, jadi ikut dihitung.
 */
export async function getMonthSummary(userId: UserId, today: string) {
  const { start, end } = monthRange(today);
  const inMonth = and(
    eq(transactions.userId, userId),
    gte(transactions.date, start),
    lt(transactions.date, end),
  );
  const total = sql<string>`SUM(${transactions.amount})`;

  const [totals, byCategory] = await Promise.all([
    db
      .select({ type: transactions.type, total })
      .from(transactions)
      .where(and(inMonth, sql`${transactions.type} IN ('income', 'expense')`))
      .groupBy(transactions.type),
    db
      .select({ categoryId: categories.id, name: categories.name, total })
      .from(transactions)
      .innerJoin(categories, eq(categories.id, transactions.categoryId))
      .where(and(inMonth, eq(transactions.type, "expense")))
      .groupBy(categories.id, categories.name)
      .orderBy(desc(total)),
  ]);

  const totalOf = (type: string) => toNumber(totals.find((t) => t.type === type)?.total ?? 0);
  return {
    income: totalOf("income"),
    expense: totalOf("expense"),
    byCategory: byCategory.map((c) => ({ ...c, total: toNumber(c.total) })),
  };
}

// Daftar transaksi terbaru memakai query yang sama dengan halaman Riwayat.
export { getRecentTransactions, type TransactionRow as RecentTransaction } from "./transaction-list";

/**
 * Saldo satu akun dengan rumus yang sama seperti getAccountBalances().
 * Mengembalikan null kalau akunnya tidak ada.
 */
export async function getAccountBalance(userId: UserId, accountId: number): Promise<number | null> {
  const [[account], [moves]] = await Promise.all([
    db
      .select({ openingBalance: accounts.openingBalance })
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.id, accountId))),
    db
      .select({
        delta: sql<string>`COALESCE(SUM(CASE
          WHEN ${transactions.accountId} = ${accountId} AND ${transactions.type} IN ('income', 'adjustment')
            THEN ${transactions.amount}
          WHEN ${transactions.accountId} = ${accountId} THEN -${transactions.amount}
          ELSE ${transactions.amount}
        END), 0)`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          or(
            eq(transactions.accountId, accountId),
            and(eq(transactions.type, "transfer"), eq(transactions.toAccountId, accountId)),
          ),
        ),
      ),
  ]);
  if (!account) return null;
  return account.openingBalance + toNumber(moves.delta);
}
