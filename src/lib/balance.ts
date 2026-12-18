import type { Transaction } from "@/db/schema";

export type BalanceTransaction = Pick<Transaction, "type" | "amount" | "accountId" | "toAccountId">;

/**
 * Saldo akun = opening_balance + pemasukan − pengeluaran − transfer keluar
 *              + transfer masuk + adjustment.
 * Saldo tidak pernah disimpan; selalu dihitung ulang dari transaksi.
 */
export function calculateBalance(
  accountId: number,
  openingBalance: number,
  txs: readonly BalanceTransaction[],
): number {
  let balance = openingBalance;

  for (const tx of txs) {
    switch (tx.type) {
      case "income":
        if (tx.accountId === accountId) balance += tx.amount;
        break;
      case "expense":
        if (tx.accountId === accountId) balance -= tx.amount;
        break;
      case "adjustment":
        // amount boleh negatif
        if (tx.accountId === accountId) balance += tx.amount;
        break;
      case "transfer":
        if (tx.accountId === accountId) balance -= tx.amount;
        if (tx.toAccountId === accountId) balance += tx.amount;
        break;
    }
  }

  return balance;
}
