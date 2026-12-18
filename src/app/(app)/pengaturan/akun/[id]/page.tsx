import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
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
import { AccountForm } from "../account-form";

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
  await requireAuth();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const [account, usage] = await Promise.all([getAccount(id), getAccountUsage(id)]);
  if (!account) notFound();

  const archived = account.archivedAt !== null;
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
