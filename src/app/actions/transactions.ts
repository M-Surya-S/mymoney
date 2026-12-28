"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { todayInWITA } from "@/lib/date";
import {
  assertId,
  readForm,
  serviceErrorState,
  validationErrorState,
  type FormState,
} from "@/lib/form-state";
import { formatRupiah } from "@/lib/money";
import {
  createAdjustment,
  createIncomeExpense,
  createTransfer,
  deleteTransaction,
  updateIncomeExpense,
  updateTransfer,
} from "@/lib/services/transactions";
import { AdjustmentSchema, IncomeExpenseSchema, TransferSchema } from "@/lib/validation/transaction";

const FIELDS = ["type", "amount", "accountId", "categoryId", "date", "note"] as const;

export async function createIncomeExpenseAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireAuth();
  const values = readForm(formData, FIELDS);
  const parsed = IncomeExpenseSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await createIncomeExpense(user.id, parsed.data, { today: todayInWITA() });
  if (!result.ok) return serviceErrorState(result, values);

  revalidatePath("/", "layout");
  const label = parsed.data.type === "income" ? "Pemasukan" : "Pengeluaran";
  return {
    success: `${label} ${formatRupiah(parsed.data.amount)} tersimpan.`,
    savedId: result.id,
    // Jenis, akun, dan tanggal dipertahankan untuk mencatat berikutnya.
    values: { type: values.type, accountId: values.accountId, date: values.date },
  };
}

const TRANSFER_FIELDS = ["amount", "fromAccountId", "toAccountId", "fee", "date", "note"] as const;

export async function createTransferAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireAuth();
  const values = readForm(formData, TRANSFER_FIELDS);
  const parsed = TransferSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await createTransfer(user.id, parsed.data, { today: todayInWITA() });
  if (!result.ok) return serviceErrorState(result, values);

  revalidatePath("/", "layout");
  const { amount, fee } = parsed.data;
  return {
    success:
      `Transfer ${formatRupiah(amount)} tersimpan` +
      (fee > 0 ? `, dengan biaya admin ${formatRupiah(fee)}.` : "."),
    savedId: result.id,
    // Akun asal, akun tujuan, dan tanggal dipertahankan.
    values: { fromAccountId: values.fromAccountId, toAccountId: values.toAccountId, date: values.date },
  };
}

/**
 * Hapus transaksi lalu kembali ke Riwayat bulan transaksi itu.
 * id dan bulan diikat lewat .bind() di halaman, jadi diperiksa lagi di sini.
 */
export async function deleteTransactionAction(id: number, month: string): Promise<FormState> {
  const user = await requireAuth();
  const result = await deleteTransaction(user.id, assertId(id));
  if (!result.ok) return serviceErrorState(result);

  revalidatePath("/", "layout");
  redirect(/^\d{4}-\d{2}$/.test(month) ? `/riwayat?bulan=${month}` : "/riwayat");
}

/** Simpan perubahan pemasukan/pengeluaran lalu kembali ke halaman detailnya. */
export async function updateIncomeExpenseAction(
  id: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireAuth();
  const txId = assertId(id);
  const values = readForm(formData, FIELDS);
  const parsed = IncomeExpenseSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await updateIncomeExpense(user.id, txId, parsed.data, {
    today: todayInWITA(),
  });
  if (!result.ok) return serviceErrorState(result, values);

  revalidatePath("/", "layout");
  redirect(`/riwayat/${txId}`);
}

/** Simpan perubahan transfer (dan biaya adminnya) lalu kembali ke halaman detailnya. */
export async function updateTransferAction(
  id: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireAuth();
  const txId = assertId(id);
  const values = readForm(formData, TRANSFER_FIELDS);
  const parsed = TransferSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await updateTransfer(user.id, txId, parsed.data, { today: todayInWITA() });
  if (!result.ok) return serviceErrorState(result, values);

  revalidatePath("/", "layout");
  redirect(`/riwayat/${txId}`);
}

/** Penyesuaian saldo dari halaman Ubah akun; form tetap terbuka dan menampilkan hasilnya. */
export async function createAdjustmentAction(
  accountId: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireAuth();
  const values = readForm(formData, ["actualAmount", "note"]);
  const parsed = AdjustmentSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await createAdjustment(user.id, assertId(accountId), parsed.data, {
    today: todayInWITA(),
  });
  if (!result.ok) return serviceErrorState(result, values);

  revalidatePath("/", "layout");
  const sign = result.delta > 0 ? "+" : "−";
  return {
    success: `Saldo disesuaikan (${sign}${formatRupiah(Math.abs(result.delta))}).`,
    savedId: result.id,
  };
}
