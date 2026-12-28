import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Pencil } from "lucide-react";
import { deleteTransactionAction } from "@/app/actions/transactions";
import { DeleteButton } from "@/components/delete-button";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { requireAuth } from "@/lib/auth";
import { formatHari } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { getTransactionDetail } from "@/lib/services/transaction-list";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Detail transaksi · MyMoney" };

const TYPE_LABELS = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  transfer: "Transfer",
  adjustment: "Penyesuaian saldo",
} as const;

export default function DetailTransaksiPage({ params }: PageProps<"/riwayat/[id]">) {
  return (
    <Suspense>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<"/riwayat/[id]">["params"] }) {
  const user = await requireAuth();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const detail = await getTransactionDetail(user.id, id);
  if (!detail) notFound();
  const { tx, fee } = detail;
  const month = tx.date.slice(0, 7);

  // Penyesuaian bisa menambah atau mengurangi saldo, jadi tandanya ikut nominal.
  const sign =
    tx.type === "income" || (tx.type === "adjustment" && tx.amount > 0)
      ? "+"
      : tx.type === "expense" || (tx.type === "adjustment" && tx.amount < 0)
        ? "−"
        : "";
  const amountClass = tx.type === "income" ? "text-emerald-700" : tx.type === "expense" ? "text-red-600" : "";

  // Pesan konfirmasi menyebut apa saja yang ikut hilang.
  const confirmMessage =
    tx.type === "transfer" && fee
      ? `Hapus transfer ${formatRupiah(tx.amount)} ini? Biaya admin ${formatRupiah(fee.amount)} yang tertaut ikut terhapus. Tindakan ini tidak bisa dibatalkan.`
      : `Hapus transaksi ${formatRupiah(tx.amount)} ini? Tindakan ini tidak bisa dibatalkan.`;

  return (
    <>
      <PageHeader title="Detail transaksi" backHref={`/riwayat?bulan=${month}`} />

      <section className="mb-6 rounded-2xl border bg-background p-5 text-center">
        <p className="text-sm text-muted-foreground">{TYPE_LABELS[tx.type]}</p>
        <p className={cn("mt-1 text-3xl font-semibold tabular-nums", amountClass)}>
          {sign}
          {formatRupiah(Math.abs(tx.amount))}
        </p>
      </section>

      <dl className="mb-8 divide-y rounded-2xl border bg-background text-sm">
        {tx.type === "transfer" ? (
          <>
            <Row label="Dari akun" value={tx.accountName} />
            <Row label="Ke akun" value={tx.toAccountName} />
            <Row label="Biaya admin" value={fee ? formatRupiah(fee.amount) : "Tidak ada"} />
          </>
        ) : (
          <>
            <Row label="Akun" value={tx.accountName} />
            {tx.categoryName && <Row label="Pos" value={tx.categoryName} />}
          </>
        )}
        <Row label="Tanggal" value={formatHari(tx.date)} />
        <Row label="Catatan" value={tx.note ?? "—"} />
        {tx.parentId && (
          <Row
            label="Bagian dari"
            value={
              <Link href={`/riwayat/${tx.parentId}`} className="font-medium underline underline-offset-4">
                Lihat transfernya
              </Link>
            }
          />
        )}
      </dl>

      <div className="flex flex-col gap-3">
        {tx.type === "adjustment" ? null : tx.parentId ? (
          <p className="text-center text-xs text-muted-foreground">
            Biaya admin diubah lewat transfernya.
          </p>
        ) : (
          <Link
            href={`/riwayat/${tx.id}/ubah`}
            className={buttonVariants({ size: "lg", className: "h-11 w-full" })}
          >
            <Pencil aria-hidden />
            Ubah transaksi
          </Link>
        )}
        <DeleteButton
          action={deleteTransactionAction.bind(null, tx.id, month)}
          label="Hapus transaksi"
          confirmMessage={confirmMessage}
        />
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{value}</dd>
    </div>
  );
}
