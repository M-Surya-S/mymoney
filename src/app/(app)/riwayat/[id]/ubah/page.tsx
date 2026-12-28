import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { updateIncomeExpenseAction, updateTransferAction } from "@/app/actions/transactions";
import { PageHeader } from "@/components/page-header";
import { requireAuth } from "@/lib/auth";
import { todayInWITA } from "@/lib/date";
import { listAccounts } from "@/lib/services/accounts";
import { listCategories } from "@/lib/services/categories";
import { getTransactionDetail } from "@/lib/services/transaction-list";
import { IncomeExpenseForm } from "@/app/(app)/catat/income-expense-form";
import { TransferForm } from "@/app/(app)/catat/transfer-form";

export const metadata: Metadata = { title: "Ubah transaksi · MyMoney" };

export default function UbahTransaksiPage({ params }: PageProps<"/riwayat/[id]/ubah">) {
  return (
    <Suspense>
      <EditTransaction params={params} />
    </Suspense>
  );
}

async function EditTransaction({ params }: { params: PageProps<"/riwayat/[id]/ubah">["params"] }) {
  const user = await requireAuth();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const [detail, accounts, categories] = await Promise.all([
    getTransactionDetail(user.id, id),
    listAccounts(user.id),
    listCategories(user.id),
  ]);
  if (!detail) notFound();
  const { tx, fee } = detail;

  // Biaya admin diubah lewat transfernya; penyesuaian saldo belum bisa diedit.
  if (tx.parentId) redirect(`/riwayat/${tx.parentId}/ubah`);
  if (tx.type === "adjustment") redirect(`/riwayat/${id}`);

  // Akun/pos yang diarsipkan hanya ditawarkan kalau sedang dipakai transaksi ini.
  const keepAccounts = [tx.accountId, tx.toAccountId];
  const accountOptions = accounts
    .filter((a) => !a.archivedAt || keepAccounts.includes(a.id))
    .map(({ id, name, type }) => ({ id, name, type }));
  const categoryOptions = categories
    .filter((c) => !c.archivedAt || c.id === tx.categoryId)
    .map(({ id, name, kind }) => ({ id, name, kind }));

  const today = todayInWITA();
  const backHref = `/riwayat/${id}`;
  const common = { amount: String(tx.amount), date: tx.date, note: tx.note ?? "" };

  return (
    <>
      <PageHeader title="Ubah transaksi" backHref={backHref} />
      {tx.type === "transfer" ? (
        <TransferForm
          action={updateTransferAction.bind(null, id)}
          initialValues={{
            ...common,
            fromAccountId: String(tx.accountId),
            toAccountId: String(tx.toAccountId),
            fee: fee ? String(fee.amount) : "",
          }}
          submitLabel="Simpan perubahan"
          accounts={accountOptions}
          today={today}
        />
      ) : (
        <IncomeExpenseForm
          action={updateIncomeExpenseAction.bind(null, id)}
          initialValues={{
            ...common,
            type: tx.type,
            accountId: String(tx.accountId),
            categoryId: String(tx.categoryId),
          }}
          submitLabel="Simpan perubahan"
          type={tx.type}
          accounts={accountOptions}
          categories={categoryOptions}
          today={today}
        />
      )}
    </>
  );
}
