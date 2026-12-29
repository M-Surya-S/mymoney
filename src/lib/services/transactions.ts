import "server-only";
import { and, eq, inArray, max } from "drizzle-orm";
import { db } from "@/db";
import {
  ADMIN_FEE_SLUG,
  accounts,
  categories,
  transactions,
  type Account,
  type Transaction,
  type UserId,
} from "@/db/schema";
import { formatTanggal } from "@/lib/date";
import { demoLimitError, type Tx } from "@/lib/demo-limit";
import type { AdjustmentInput, IncomeExpenseInput, TransferInput } from "@/lib/validation/transaction";
import { getAccountBalance } from "./dashboard";
import type { ServiceResult } from "./result";

// Pemanggil (Server Action) wajib cek login dulu dengan requireAuth(), lalu
// meneruskan id user-nya. Transaksi, akun, dan pos milik user lain dianggap
// tidak ada.

type Options = {
  /** Tanggal hari ini (WITA), dikirim dari luar supaya mudah dites. */
  today: string;
};

type Failure = Extract<ServiceResult, { ok: false }>;

const KIND_LABEL = { income: "pemasukan", expense: "pengeluaran" } as const;
const NOT_FOUND: Failure = { ok: false, error: "Transaksi tidak ditemukan." };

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

/**
 * Akun/pos yang diarsipkan tidak bisa dipilih untuk transaksi baru. Saat
 * mengedit, akun/pos lama yang sudah diarsipkan tetap boleh dipertahankan.
 */
const usable = (item: { id: number; archivedAt: Date | null }, keepIds: (number | null | undefined)[]) =>
  !item.archivedAt || keepIds.includes(item.id);

/** Baris dengan id itu, hanya kalau milik user ini. */
const owned = (userId: UserId, id: number) =>
  and(eq(transactions.userId, userId), eq(transactions.id, id));

async function getTransaction(userId: UserId, id: number): Promise<Transaction | null> {
  const [row] = await db.select().from(transactions).where(owned(userId, id));
  return row ?? null;
}

// ---------- Pemasukan / pengeluaran ----------

async function validateIncomeExpense(
  userId: UserId,
  input: IncomeExpenseInput,
  today: string,
  current?: Transaction,
): Promise<Failure | null> {
  const [[account], [category]] = await Promise.all([
    db
      .select()
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.id, input.accountId))),
    db
      .select()
      .from(categories)
      .where(and(eq(categories.userId, userId), eq(categories.id, input.categoryId))),
  ]);

  if (!account || !usable(account, [current?.accountId])) {
    return { ok: false, field: "accountId", error: "Akun tidak ditemukan atau sudah diarsipkan." };
  }
  if (!category || !usable(category, [current?.categoryId])) {
    return { ok: false, field: "categoryId", error: "Pos tidak ditemukan atau sudah diarsipkan." };
  }
  if (category.kind !== input.type) {
    return { ok: false, field: "categoryId", error: `Pos ini bukan pos ${KIND_LABEL[input.type]}.` };
  }
  return checkDate(input.date, today, account);
}

export async function createIncomeExpense(
  userId: UserId,
  input: IncomeExpenseInput,
  { today }: Options,
): Promise<ServiceResult> {
  const error = await validateIncomeExpense(userId, input, today);
  if (error) return error;

  return db.transaction(async (tx) => {
    const full = await demoLimitError(tx, userId, "transactions");
    if (full) return full;

    const [{ id }] = await tx
      .insert(transactions)
      .values({
        userId,
        type: input.type,
        amount: input.amount,
        accountId: input.accountId,
        categoryId: input.categoryId,
        date: input.date,
        note: input.note,
      })
      .$returningId();
    return { ok: true, id };
  });
}

/**
 * Jenis (pemasukan/pengeluaran) tidak bisa diganti lewat edit. Biaya admin
 * transfer juga tidak diedit sendiri, tapi lewat transfernya.
 */
export async function updateIncomeExpense(
  userId: UserId,
  id: number,
  input: IncomeExpenseInput,
  { today }: Options,
): Promise<ServiceResult> {
  const current = await getTransaction(userId, id);
  if (!current || (current.type !== "income" && current.type !== "expense")) return NOT_FOUND;
  if (current.parentId !== null) {
    return { ok: false, error: "Biaya admin diubah lewat transfernya." };
  }
  if (current.type !== input.type) {
    return { ok: false, error: "Jenis transaksi tidak bisa diganti. Hapus lalu catat ulang." };
  }

  const error = await validateIncomeExpense(userId, input, today, current);
  if (error) return error;

  await db
    .update(transactions)
    .set({
      amount: input.amount,
      accountId: input.accountId,
      categoryId: input.categoryId,
      date: input.date,
      note: input.note,
    })
    .where(owned(userId, id));
  return { ok: true, id };
}

// ---------- Transfer ----------

type TransferCheck = { ok: true; from: Account; to: Account } | Failure;

async function validateTransfer(
  userId: UserId,
  input: TransferInput,
  today: string,
  current?: Transaction,
): Promise<TransferCheck> {
  if (input.fromAccountId === input.toAccountId) {
    return { ok: false, field: "toAccountId", error: "Akun tujuan harus berbeda dari akun asal." };
  }

  const rows = await db
    .select()
    .from(accounts)
    .where(
      and(
        eq(accounts.userId, userId),
        inArray(accounts.id, [input.fromAccountId, input.toAccountId]),
      ),
    );
  const from = rows.find((a) => a.id === input.fromAccountId);
  const to = rows.find((a) => a.id === input.toAccountId);
  // Saat edit, akun lama (asal atau tujuan) yang diarsipkan tetap boleh.
  const keep = [current?.accountId, current?.toAccountId];

  if (!from || !usable(from, keep)) {
    return { ok: false, field: "fromAccountId", error: "Akun asal tidak ditemukan atau sudah diarsipkan." };
  }
  if (!to || !usable(to, keep)) {
    return { ok: false, field: "toAccountId", error: "Akun tujuan tidak ditemukan atau sudah diarsipkan." };
  }
  const dateError = checkDate(input.date, today, from, true) ?? checkDate(input.date, today, to, true);
  if (dateError) return dateError;
  return { ok: true, from, to };
}

/**
 * Id pos Biaya admin milik user ini. Dibuat kalau belum ada, misalnya karena
 * pemilik mengisi posnya sendiri tanpa `db:seed`. Kalau pos bernama
 * "Biaya admin" sudah dibuat lewat Pengaturan, pos itu yang diberi slug.
 * Dipanggil setelah demoLimitError(), yang mengunci baris user, jadi dua
 * transfer bersamaan tidak membuat pos ini dua kali.
 */
async function ensureAdminFeeCategory(tx: Tx, userId: UserId): Promise<number> {
  const find = () =>
    tx
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.userId, userId), eq(categories.slug, ADMIN_FEE_SLUG)));

  const [existing] = await find();
  if (existing) return existing.id;

  const [{ last }] = await tx
    .select({ last: max(categories.sortOrder) })
    .from(categories)
    .where(eq(categories.userId, userId));
  await tx
    .insert(categories)
    .values({ userId, name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG, sortOrder: (last ?? 0) + 1 })
    // Pos sistem tidak bisa diarsipkan, jadi arsipnya ikut dibuka.
    .onDuplicateKeyUpdate({ set: { slug: ADMIN_FEE_SLUG, archivedAt: null } });
  const [created] = await find();
  return created.id;
}

/** Isi baris biaya admin: dari akun asal, tanggal sama dengan transfernya. */
const feeValues = (input: TransferInput, to: Account) => ({
  amount: input.fee,
  accountId: input.fromAccountId,
  date: input.date,
  note: `Biaya admin transfer ke ${to.name}`,
});

/**
 * Transfer hanya memindahkan saldo, jadi bukan pemasukan/pengeluaran.
 * Biaya admin (kalau ada) dicatat sebagai pengeluaran terpisah dari akun asal
 * di pos Biaya admin, tertaut ke transfer lewat parent_id. Keduanya disimpan
 * dalam satu database transaction: tersimpan bersama atau gagal bersama.
 */
export async function createTransfer(
  userId: UserId,
  input: TransferInput,
  { today }: Options,
): Promise<ServiceResult> {
  const check = await validateTransfer(userId, input, today);
  if (!check.ok) return check;
  const { from, to } = check;

  // db.transaction: kalau ada error di dalamnya, semua perubahan dibatalkan (ROLLBACK).
  return db.transaction(async (tx) => {
    const full = await demoLimitError(tx, userId, "transactions", input.fee > 0 ? 2 : 1);
    if (full) return full;

    const [{ id: transferId }] = await tx
      .insert(transactions)
      .values({
        userId,
        type: "transfer",
        amount: input.amount,
        accountId: from.id,
        toAccountId: to.id,
        date: input.date,
        note: input.note,
      })
      .$returningId();

    if (input.fee > 0) {
      await tx.insert(transactions).values({
        userId,
        type: "expense",
        categoryId: await ensureAdminFeeCategory(tx, userId),
        parentId: transferId,
        ...feeValues(input, to),
      });
    }
    return { ok: true, id: transferId };
  });
}

/**
 * Ubah transfer beserta biaya adminnya dalam satu database transaction:
 * biaya admin diperbarui, ditambah (sebelumnya tidak ada), atau dihapus
 * (dikosongkan), mengikuti isian form.
 */
export async function updateTransfer(
  userId: UserId,
  id: number,
  input: TransferInput,
  { today }: Options,
): Promise<ServiceResult> {
  const current = await getTransaction(userId, id);
  if (!current || current.type !== "transfer") return NOT_FOUND;

  const check = await validateTransfer(userId, input, today, current);
  if (!check.ok) return check;
  const { to } = check;

  return db.transaction(async (tx) => {
    // Dipanggil untuk setiap perubahan, juga saat biaya admin dikosongkan, karena
    // fungsi ini mengunci baris user. Tanpa kunci, dua tab yang menyimpan transfer
    // yang sama bersamaan bisa menghilangkan biaya adminnya.
    const full = await demoLimitError(tx, userId, "transactions");

    const [fee] = await tx
      .select({ id: transactions.id })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.parentId, id)));

    // Jumlah baris hanya bertambah kalau sebelumnya tidak ada biaya admin.
    // Ditolak sebelum mengubah apa pun, jadi transfernya tetap utuh.
    if (full && input.fee > 0 && !fee) return full;

    await tx
      .update(transactions)
      .set({
        amount: input.amount,
        accountId: input.fromAccountId,
        toAccountId: input.toAccountId,
        date: input.date,
        note: input.note,
      })
      .where(owned(userId, id));

    if (input.fee === 0) {
      if (fee) await tx.delete(transactions).where(owned(userId, fee.id));
    } else if (fee) {
      await tx.update(transactions).set(feeValues(input, to)).where(owned(userId, fee.id));
    } else {
      await tx.insert(transactions).values({
        userId,
        type: "expense",
        categoryId: await ensureAdminFeeCategory(tx, userId),
        parentId: id,
        ...feeValues(input, to),
      });
    }
    return { ok: true, id };
  });
}

/**
 * Hapus satu transaksi. Biaya admin yang tertaut ke transfer ikut terhapus
 * oleh database (FK parent_id ON DELETE CASCADE), jadi tidak perlu query kedua.
 */
export async function deleteTransaction(userId: UserId, id: number): Promise<ServiceResult> {
  const [result] = await db.delete(transactions).where(owned(userId, id));
  if (result.affectedRows === 0) return NOT_FOUND;
  return { ok: true, id };
}

/**
 * Penyesuaian saldo: menyamakan saldo di aplikasi dengan saldo asli.
 * Selisihnya (boleh negatif) dicatat sebagai transaksi `adjustment` bertanggal
 * hari ini, tanpa pos, sehingga tidak dihitung sebagai pemasukan/pengeluaran.
 * Akun yang diarsipkan tetap boleh disesuaikan (misalnya untuk menolkan saldo).
 */
export async function createAdjustment(
  userId: UserId,
  accountId: number,
  input: AdjustmentInput,
  { today }: Options,
): Promise<{ ok: true; id: number; delta: number } | Failure> {
  const [account] = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.id, accountId)));
  const current = await getAccountBalance(userId, accountId);
  if (!account || current === null) return { ok: false, error: "Akun tidak ditemukan." };

  // Paylater diisi sebagai sisa utang (positif), saldonya negatif.
  const actual = account.type === "paylater" ? -input.actualAmount : input.actualAmount;
  const delta = actual - current;
  if (delta === 0) {
    return { ok: false, field: "actualAmount", error: "Saldo sudah sama, tidak perlu disesuaikan." };
  }
  const dateError = checkDate(today, today, account);
  if (dateError) return dateError;

  return db.transaction(async (tx) => {
    const full = await demoLimitError(tx, userId, "transactions");
    if (full) return full;

    const [{ id }] = await tx
      .insert(transactions)
      .values({ userId, type: "adjustment", amount: delta, accountId, date: today, note: input.note })
      .$returningId();
    return { ok: true, id, delta };
  });
}
