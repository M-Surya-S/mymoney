import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { ADMIN_FEE_SLUG, accounts, categories, transactions, type Account } from "@/db/schema";
import { formatTanggal } from "@/lib/date";
import type { IncomeExpenseInput, TransferInput } from "@/lib/validation/transaction";
import type { ServiceResult } from "./result";

// Pemanggil (Server Action) wajib cek login dulu dengan requireAuth().

type Options = {
  /** Tanggal hari ini (WITA), dikirim dari luar supaya mudah dites. */
  today: string;
};

type Failure = Extract<ServiceResult, { ok: false }>;

const KIND_LABEL = { income: "pemasukan", expense: "pengeluaran" } as const;

/**
 * Tanggal transaksi tidak boleh sebelum saldo awal akun (saldo awal sudah
 * mencakup transaksi sebelumnya) dan tidak boleh setelah hari ini.
 * Tanggal "YYYY-MM-DD" bisa dibandingkan langsung sebagai teks.
 */
function checkDate(date: string, today: string, account: Account, withName = false): Failure | null {
  if (date < account.openingDate) {
    const who = withName ? `akun ${account.name}` : "akun";
    return {
      ok: false,
      field: "date",
      error: `Tanggal tidak boleh sebelum tanggal saldo awal ${who} (${formatTanggal(account.openingDate)}).`,
    };
  }
  if (date > today) {
    return { ok: false, field: "date", error: "Tanggal tidak boleh setelah hari ini." };
  }
  return null;
}

export async function createIncomeExpense(
  input: IncomeExpenseInput,
  { today }: Options,
): Promise<ServiceResult> {
  const [[account], [category]] = await Promise.all([
    db.select().from(accounts).where(eq(accounts.id, input.accountId)),
    db.select().from(categories).where(eq(categories.id, input.categoryId)),
  ]);

  if (!account || account.archivedAt) {
    return { ok: false, field: "accountId", error: "Akun tidak ditemukan atau sudah diarsipkan." };
  }
  if (!category || category.archivedAt) {
    return { ok: false, field: "categoryId", error: "Pos tidak ditemukan atau sudah diarsipkan." };
  }
  if (category.kind !== input.type) {
    return { ok: false, field: "categoryId", error: `Pos ini bukan pos ${KIND_LABEL[input.type]}.` };
  }
  const dateError = checkDate(input.date, today, account);
  if (dateError) return dateError;

  const [{ id }] = await db
    .insert(transactions)
    .values({
      type: input.type,
      amount: input.amount,
      accountId: input.accountId,
      categoryId: input.categoryId,
      date: input.date,
      note: input.note,
    })
    .$returningId();
  return { ok: true, id };
}

/**
 * Transfer hanya memindahkan saldo, jadi bukan pemasukan/pengeluaran.
 * Biaya admin (kalau ada) dicatat sebagai pengeluaran terpisah dari akun asal
 * di pos Biaya admin, tertaut ke transfer lewat parent_id. Keduanya disimpan
 * dalam satu database transaction: tersimpan bersama atau gagal bersama.
 */
export async function createTransfer(input: TransferInput, { today }: Options): Promise<ServiceResult> {
  if (input.fromAccountId === input.toAccountId) {
    return { ok: false, field: "toAccountId", error: "Akun tujuan harus berbeda dari akun asal." };
  }

  const rows = await db
    .select()
    .from(accounts)
    .where(inArray(accounts.id, [input.fromAccountId, input.toAccountId]));
  const from = rows.find((a) => a.id === input.fromAccountId);
  const to = rows.find((a) => a.id === input.toAccountId);

  if (!from || from.archivedAt) {
    return { ok: false, field: "fromAccountId", error: "Akun asal tidak ditemukan atau sudah diarsipkan." };
  }
  if (!to || to.archivedAt) {
    return { ok: false, field: "toAccountId", error: "Akun tujuan tidak ditemukan atau sudah diarsipkan." };
  }
  const dateError = checkDate(input.date, today, from, true) ?? checkDate(input.date, today, to, true);
  if (dateError) return dateError;

  let adminFeeCategoryId: number | null = null;
  if (input.fee > 0) {
    const [category] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, ADMIN_FEE_SLUG));
    if (!category) {
      return { ok: false, field: "fee", error: "Pos Biaya admin tidak ditemukan. Jalankan seed ulang." };
    }
    adminFeeCategoryId = category.id;
  }

  // db.transaction: kalau ada error di dalamnya, semua perubahan dibatalkan (ROLLBACK).
  const id = await db.transaction(async (tx) => {
    const [{ id: transferId }] = await tx
      .insert(transactions)
      .values({
        type: "transfer",
        amount: input.amount,
        accountId: from.id,
        toAccountId: to.id,
        date: input.date,
        note: input.note,
      })
      .$returningId();

    if (adminFeeCategoryId !== null) {
      await tx.insert(transactions).values({
        type: "expense",
        amount: input.fee,
        accountId: from.id,
        categoryId: adminFeeCategoryId,
        parentId: transferId,
        date: input.date,
        note: `Biaya admin transfer ke ${to.name}`,
      });
    }
    return transferId;
  });

  return { ok: true, id };
}

/**
 * Hapus satu transaksi. Biaya admin yang tertaut ke transfer ikut terhapus
 * oleh database (FK parent_id ON DELETE CASCADE), jadi tidak perlu query kedua.
 */
export async function deleteTransaction(id: number): Promise<ServiceResult> {
  const [result] = await db.delete(transactions).where(eq(transactions.id, id));
  if (result.affectedRows === 0) return { ok: false, error: "Transaksi tidak ditemukan." };
  return { ok: true, id };
}
