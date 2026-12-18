"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth";
import { todayInWITA } from "@/lib/date";
import { readForm, serviceErrorState, validationErrorState, type FormState } from "@/lib/form-state";
import { formatRupiah } from "@/lib/money";
import { createIncomeExpense } from "@/lib/services/transactions";
import { IncomeExpenseSchema } from "@/lib/validation/transaction";

const FIELDS = ["type", "amount", "accountId", "categoryId", "date", "note"] as const;

export async function createIncomeExpenseAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAuth();
  const values = readForm(formData, FIELDS);
  const parsed = IncomeExpenseSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await createIncomeExpense(parsed.data, { today: todayInWITA() });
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
