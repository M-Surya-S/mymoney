import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createAdjustmentAction } from "@/app/actions/transactions";
import {
  deleteAccountAction,
  setAccountArchivedAction,
  updateAccountAction,
} from "@/app/actions/accounts";
import { ArchiveButton } from "@/components/archive-button";
import { DeleteButton } from "@/components/delete-button";
import { PageHeader } from "@/components/page-header";
import { requireAuth } from "@/lib/auth";
import { todayInWITA } from "@/lib/date";
import { getAccount, getAccountUsage } from "@/lib/services/accounts";
import { getAccountBalance } from "@/lib/services/dashboard";
import { formatRupiah } from "@/lib/money";
import { AccountForm } from "../account-form";
import { AdjustmentForm } from "../adjustment-form";

export const metadata: Metadata = { title: "Ubah akun · MyMoney" };

export default function UbahAkunPage({ params }: PageProps<"/pengaturan/akun/[id]">) {
  return (
    <>
      <PageHeader title="Ubah akun" backHref="/pengaturan/akun" />
      <Suspense>
        <EditAccount params={params} />
      </Suspense>
    </>
  );
}

async function EditAccount({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const [account, usage, balance] = await Promise.all([
    getAccount(user.id, id),
    getAccountUsage(user.id, id),
    getAccountBalance(user.id, id),
  ]);
  if (!account) notFound();

  const archived = account.archivedAt !== null;
  // Paylater ditampilkan sebagai sisa utang (positif), sama seperti saat mengisi saldo awal.
  const isDebt = account.type === "paylater";
  const shown = isDebt ? -(balance ?? 0) : (balance ?? 0);
  const canDelete = usage.transactions === 0 && usage.presets === 0;

  return (
    <div className="flex flex-col gap-8">
      <AccountForm
        // .bind() mengikat id akun ke Server Action sebelum dikirim ke form.
        action={updateAccountAction.bind(null, id)}
        initial={{
          name: account.name,
          type: account.type,
          openingAmount: String(Math.abs(account.openingBalance)),
          openingDate: account.openingDate,
        }}
        today={todayInWITA()}
        submitLabel="Simpan perubahan"
      />

      <section aria-labelledby="adjust-title" className="flex flex-col gap-4 border-t pt-6">
        <div>
          <h2 id="adjust-title" className="font-medium">
            Sesuaikan saldo
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isDebt ? "Sisa utang" : "Saldo"} di aplikasi:{" "}
            <span className="font-medium text-foreground tabular-nums">{formatRupiah(shown)}</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Kalau berbeda dengan aslinya, selisihnya dicatat sebagai penyesuaian hari ini. Penyesuaian
            tidak dihitung sebagai pemasukan atau pengeluaran.
          </p>
        </div>
        <AdjustmentForm action={createAdjustmentAction.bind(null, id)} isDebt={isDebt} />
      </section>

      <div className="flex flex-col gap-4 border-t pt-6">
        <ArchiveButton
          archived={archived}
          action={setAccountArchivedAction.bind(null, id, !archived)}
          hint={
            archived
              ? "Akun akan muncul lagi di pilihan saat mencatat transaksi."
              : "Akun disembunyikan dari pilihan saat mencatat. Riwayat transaksinya tetap ada."
          }
        />
        {canDelete ? (
          <DeleteButton
            action={deleteAccountAction.bind(null, id)}
            label="Hapus akun"
            confirmMessage={`Hapus akun "${account.name}"? Tindakan ini tidak bisa dibatalkan.`}
          />
        ) : (
          <p className="text-xs text-muted-foreground">
            {usage.transactions > 0
              ? `Akun ini punya ${usage.transactions} transaksi, jadi tidak bisa dihapus. Arsipkan saja.`
              : "Akun ini dipakai tombol cepat, jadi belum bisa dihapus."}
          </p>
        )}
      </div>
    </div>
  );
}
