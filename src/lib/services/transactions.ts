import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, categories, transactions } from "@/db/schema";
import { formatTanggal } from "@/lib/date";
import type { IncomeExpenseInput } from "@/lib/validation/transaction";
import type { ServiceResult } from "./result";

// Pemanggil (Server Action) wajib cek login dulu dengan requireAuth().

type Options = {
  /** Tanggal hari ini (WITA), dikirim dari luar supaya mudah dites. */
  today: string;
};

const KIND_LABEL = { income: "pemasukan", expense: "pengeluaran" } as const;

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
  // Tanggal "YYYY-MM-DD" bisa dibandingkan langsung sebagai teks.
  if (input.date < account.openingDate) {
    return {
      ok: false,
      field: "date",
      error: `Tanggal tidak boleh sebelum tanggal saldo awal akun (${formatTanggal(account.openingDate)}).`,
    };
  }
  if (input.date > today) {
    return { ok: false, field: "date", error: "Tanggal tidak boleh setelah hari ini." };
  }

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
