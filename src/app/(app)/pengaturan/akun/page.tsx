import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { ListLink, ListSection, ListSkeleton } from "@/components/list";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { ACCOUNT_TYPES } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { formatTanggal } from "@/lib/date";
import { ACCOUNT_TYPE_LABELS } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { listAccounts } from "@/lib/services/accounts";

export const metadata: Metadata = { title: "Akun · MyMoney" };

// Bagian statis (judul, tombol) langsung tampil; daftar dari database
// di-stream belakangan lewat <Suspense>.
export default function AkunPage() {
  return (
    <>
      <PageHeader
        title="Akun"
        backHref="/pengaturan"
        action={
          <Link href="/pengaturan/akun/baru" className={buttonVariants({ size: "sm" })}>
            <Plus aria-hidden />
            Tambah
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <AccountList />
      </Suspense>
    </>
  );
}

async function AccountList() {
  const user = await requireAuth();
  const rows = await listAccounts(user.id);
  const active = rows.filter((a) => !a.archivedAt);
  const archived = rows.filter((a) => a.archivedAt);

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Belum ada akun.</p>;
  }

  return (
    <>
      {ACCOUNT_TYPES.map((type) => {
        const group = active.filter((a) => a.type === type);
        if (group.length === 0) return null;
        return (
          <ListSection key={type} title={ACCOUNT_TYPE_LABELS[type]}>
            {group.map((a) => (
              <ListLink
                key={a.id}
                href={`/pengaturan/akun/${a.id}`}
                title={a.name}
                subtitle={`Saldo awal per ${formatTanggal(a.openingDate)}`}
                trailing={formatRupiah(a.openingBalance)}
              />
            ))}
          </ListSection>
        );
      })}

      {archived.length > 0 && (
        <ListSection title="Diarsipkan">
          {archived.map((a) => (
            <ListLink
              key={a.id}
              href={`/pengaturan/akun/${a.id}`}
              title={<span className="text-muted-foreground">{a.name}</span>}
              subtitle={ACCOUNT_TYPE_LABELS[a.type]}
            />
          ))}
        </ListSection>
      )}
    </>
  );
}
