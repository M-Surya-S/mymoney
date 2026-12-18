import "server-only";
import { and, asc, desc, eq, gte, lt, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { db } from "@/db";
import { accounts, categories, transactions } from "@/db/schema";
import { monthRange } from "@/lib/date";

// Pemanggil (halaman) wajib cek login dulu dengan requireAuth().

// SUM di MySQL menghasilkan DECIMAL yang dikirim mysql2 sebagai teks,
// jadi diubah ke number. Nominal rupiah bulat aman di number.
const toNumber = (value: string | number | null) => Number(value ?? 0);

/**
 * Saldo setiap akun, dihitung di database (tidak disimpan):
 * opening_balance + pemasukan − pengeluaran − transfer keluar + transfer masuk + adjustment.
 * Rumusnya sama dengan calculateBalance() di src/lib/balance.ts.
 * Akun diarsipkan hanya ikut kalau saldonya bukan 0.
 */
export async function getAccountBalances() {
  const [rows, outgoing, incoming] = await Promise.all([
    db.select().from(accounts).orderBy(asc(accounts.sortOrder), asc(accounts.id)),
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
      .groupBy(transactions.accountId),
    // Transfer masuk ke to_account_id.
    db
      .select({ accountId: transactions.toAccountId, total: sql<string>`SUM(${transactions.amount})` })
      .from(transactions)
      .where(eq(transactions.type, "transfer"))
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
export async function getMonthSummary(today: string) {
  const { start, end } = monthRange(today);
  const inMonth = and(gte(transactions.date, start), lt(transactions.date, end));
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

// Tabel accounts dipakai dua kali dalam satu query (akun asal dan tujuan),
// jadi yang kedua diberi nama lain lewat alias.
const toAccounts = alias(accounts, "to_accounts");

/** Transaksi terbaru (tanggal lalu id menurun) beserta nama akun dan pos. */
export function getRecentTransactions(limit: number) {
  return db
    .select({
      id: transactions.id,
      date: transactions.date,
      type: transactions.type,
      amount: transactions.amount,
      note: transactions.note,
      accountName: accounts.name,
      toAccountName: toAccounts.name,
      categoryName: categories.name,
    })
    .from(transactions)
    .innerJoin(accounts, eq(accounts.id, transactions.accountId))
    .leftJoin(toAccounts, eq(toAccounts.id, transactions.toAccountId))
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .orderBy(desc(transactions.date), desc(transactions.id))
    .limit(limit);
}

export type RecentTransaction = Awaited<ReturnType<typeof getRecentTransactions>>[number];
