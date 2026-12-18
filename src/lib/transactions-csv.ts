import type { TransactionType } from "@/db/schema";
import { toCsv } from "@/lib/csv";

const TYPE_LABELS: Record<TransactionType, string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  transfer: "Transfer",
  adjustment: "Penyesuaian saldo",
};

type Row = {
  id: number;
  date: string;
  type: TransactionType;
  amount: number;
  note: string | null;
  parentId: number | null;
  accountName: string;
  toAccountName: string | null;
  categoryName: string | null;
};

const HEADER = [
  "Tanggal",
  "Jenis",
  "Nominal",
  "Akun",
  "Akun tujuan",
  "Pos",
  "Catatan",
  "ID",
  "ID transfer induk",
];

/**
 * CSV transaksi, terlama di atas (urutan yang wajar di spreadsheet).
 * Nominal berupa angka bulat tanpa pemisah ribuan supaya bisa dijumlahkan;
 * nominal selalu positif kecuali penyesuaian saldo, arahnya terbaca dari kolom Jenis.
 */
export function transactionsToCsv(rows: readonly Row[]): string {
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  return toCsv([
    HEADER,
    ...sorted.map((t) => [
      t.date,
      TYPE_LABELS[t.type],
      t.amount,
      t.accountName,
      t.toAccountName,
      t.categoryName,
      t.note,
      t.id,
      t.parentId,
    ]),
  ]);
}
