import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ListSection, ListSkeleton } from "@/components/list";
import { PageHeader } from "@/components/page-header";
import { TransactionRow } from "@/components/transaction-row";
import { ACCOUNT_TYPES } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { addMonths, formatBulan, formatHari, todayInWITA } from "@/lib/date";
import { ACCOUNT_TYPE_LABELS } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { listAccounts } from "@/lib/services/accounts";
import { listCategories } from "@/lib/services/categories";
import { listTransactions, type TransactionRow as Row } from "@/lib/services/transaction-list";
import { cn } from "@/lib/utils";
import { parseHistoryFilters, toHistoryQuery, type HistoryFilters as Filters } from "@/lib/validation/history";
import { HistoryFilters } from "./history-filters";

export const metadata: Metadata = { title: "Riwayat · MyMoney" };

// searchParams adalah Promise. Promise itu diteruskan ke komponen di dalam
// <Suspense> dan baru di-await di sana, supaya judul halaman tetap langsung tampil.
export default function RiwayatPage({ searchParams }: PageProps<"/riwayat">) {
  return (
    <>
      <PageHeader title="Riwayat" />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <History searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function History({ searchParams }: { searchParams: PageProps<"/riwayat">["searchParams"] }) {
  await requireAuth();
  const today = todayInWITA();
  const filters = parseHistoryFilters(await searchParams, today);
  const [rows, accounts, categories] = await Promise.all([
    listTransactions(filters),
    listAccounts(),
    listCategories(),
  ]);

  // Akun dan pos yang diarsipkan tetap bisa dipilih, karena riwayatnya masih ada.
  const accountOptions = ACCOUNT_TYPES.flatMap((t) =>
    accounts
      .filter((a) => a.type === t)
      .map((a) => ({
        value: String(a.id),
        label: a.archivedAt ? `${a.name} (arsip)` : a.name,
        group: ACCOUNT_TYPE_LABELS[t],
      })),
  );
  const categoryOptions = (["expense", "income"] as const).flatMap((kind) =>
    categories
      .filter((c) => c.kind === kind)
      .map((c) => ({
        value: String(c.id),
        label: c.archivedAt ? `${c.name} (arsip)` : c.name,
        group: kind === "expense" ? "Pengeluaran" : "Pemasukan",
      })),
  );

  return (
    <>
      <MonthNav filters={filters} currentMonth={today.slice(0, 7)} />
      <HistoryFilters filters={filters} accountOptions={accountOptions} categoryOptions={categoryOptions}>
        <TransactionList
          rows={rows}
          filtered={!!(filters.accountId || filters.categoryId || filters.type)}
          month={filters.month}
        />
      </HistoryFilters>
    </>
  );
}

/** Pindah bulan lewat tautan biasa: filter lain ikut terbawa di URL. */
function MonthNav({ filters, currentMonth }: { filters: Filters; currentMonth: string }) {
  const href = (month: string) => `/riwayat?${toHistoryQuery({ ...filters, month })}`;
  const isCurrent = filters.month >= currentMonth;
  const arrow = "flex size-11 items-center justify-center rounded-xl active:bg-muted";

  return (
    <div className="mb-5 flex items-center justify-between rounded-2xl border bg-background p-1.5">
      <Link href={href(addMonths(filters.month, -1))} className={arrow} aria-label="Bulan sebelumnya">
        <ChevronLeft className="size-5" aria-hidden />
      </Link>
      <h2 className="text-base font-semibold">{formatBulan(`${filters.month}-01`)}</h2>
      {isCurrent ? (
        <span className={cn(arrow, "text-muted-foreground/40")} aria-hidden>
          <ChevronRight className="size-5" />
        </span>
      ) : (
        <Link href={href(addMonths(filters.month, 1))} className={arrow} aria-label="Bulan berikutnya">
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      )}
    </div>
  );
}

function TransactionList({ rows, filtered, month }: { rows: Row[]; filtered: boolean; month: string }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border bg-background px-4 py-10 text-center text-sm text-muted-foreground">
        <p>Tidak ada transaksi{filtered ? " yang cocok dengan filter." : " di bulan ini."}</p>
        {filtered && (
          <Link
            href={`/riwayat?bulan=${month}`}
            className="mt-2 inline-block font-medium text-foreground underline underline-offset-4"
          >
            Hapus filter
          </Link>
        )}
      </div>
    );
  }

  // Ringkasan dari baris yang tampil. Transfer dan penyesuaian tidak dihitung.
  const sum = (type: "income" | "expense") =>
    rows.filter((r) => r.type === type).reduce((total, r) => total + r.amount, 0);

  // Baris sudah terurut tanggal menurun, jadi cukup dikelompokkan berurutan.
  const days = new Map<string, Row[]>();
  for (const row of rows) days.set(row.date, [...(days.get(row.date) ?? []), row]);

  return (
    <>
      <dl className="mb-7 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-emerald-50 px-4 py-3.5 text-emerald-800">
          <dt className="text-sm">Pemasukan</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">{formatRupiah(sum("income"))}</dd>
        </div>
        <div className="rounded-2xl bg-red-50 px-4 py-3.5 text-red-700">
          <dt className="text-sm">Pengeluaran</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">{formatRupiah(sum("expense"))}</dd>
        </div>
      </dl>

      {[...days].map(([date, dayRows]) => (
        <ListSection key={date} title={formatHari(date)}>
          {dayRows.map((t) => (
            <TransactionRow key={t.id} t={t} showDate={false} />
          ))}
        </ListSection>
      ))}
    </>
  );
}
