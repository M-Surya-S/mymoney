import "server-only";
import { and, desc, eq, gte, lt, or, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { db } from "@/db";
import { accounts, categories, transactions } from "@/db/schema";
import { monthRange } from "@/lib/date";
import type { HistoryFilters } from "@/lib/validation/history";

// Pemanggil (halaman) wajib cek login dulu dengan requireAuth().

// Tabel accounts dipakai dua kali dalam satu query (akun asal dan tujuan),
// jadi yang kedua diberi nama lain lewat alias.
const toAccounts = alias(accounts, "to_accounts");

/** Transaksi beserta nama akun, akun tujuan, dan pos; terbaru di atas. */
function selectTransactionRows(where?: SQL) {
  return db
    .select({
      id: transactions.id,
      date: transactions.date,
      type: transactions.type,
      amount: transactions.amount,
      note: transactions.note,
      parentId: transactions.parentId,
      accountId: transactions.accountId,
      toAccountId: transactions.toAccountId,
      categoryId: transactions.categoryId,
      accountName: accounts.name,
      toAccountName: toAccounts.name,
      categoryName: categories.name,
    })
    .from(transactions)
    .innerJoin(accounts, eq(accounts.id, transactions.accountId))
    .leftJoin(toAccounts, eq(toAccounts.id, transactions.toAccountId))
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(where)
    .orderBy(desc(transactions.date), desc(transactions.id));
}

export type TransactionRow = Awaited<ReturnType<typeof selectTransactionRows>>[number];

export function getRecentTransactions(limit: number) {
  return selectTransactionRows().limit(limit);
}

/**
 * Riwayat satu bulan dengan filter opsional. Filter akun mencakup transfer
 * keluar maupun masuk ke akun itu.
 */
export function listTransactions(filters: HistoryFilters) {
  const { start, end } = monthRange(`${filters.month}-01`);
  const conditions: (SQL | undefined)[] = [gte(transactions.date, start), lt(transactions.date, end)];

  if (filters.accountId) {
    conditions.push(
      or(eq(transactions.accountId, filters.accountId), eq(transactions.toAccountId, filters.accountId)),
    );
  }
  if (filters.categoryId) conditions.push(eq(transactions.categoryId, filters.categoryId));
  if (filters.type) conditions.push(eq(transactions.type, filters.type));

  return selectTransactionRows(and(...conditions));
}

/**
 * Satu transaksi untuk halaman detail. Untuk transfer, `fee` berisi biaya
 * admin yang tertaut (atau null). Biaya admin sendiri punya `parentId`.
 */
export async function getTransactionDetail(id: number) {
  const [[tx], [fee]] = await Promise.all([
    selectTransactionRows(eq(transactions.id, id)),
    selectTransactionRows(eq(transactions.parentId, id)).limit(1),
  ]);
  if (!tx) return null;
  return { tx, fee: fee ?? null };
}

/** Semua transaksi tanpa filter, untuk ekspor CSV. */
export function listAllTransactions() {
  return selectTransactionRows();
}
