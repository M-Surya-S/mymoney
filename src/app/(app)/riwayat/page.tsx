import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { ListSection, ListSkeleton } from "@/components/list";
import { PageHeader } from "@/components/page-header";
import { TransactionRow } from "@/components/transaction-row";
import { ACCOUNT_TYPES } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { addMonths, formatHari, todayInWITA } from "@/lib/date";
import { ACCOUNT_TYPE_LABELS } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { listAccounts } from "@/lib/services/accounts";
import { listCategories } from "@/lib/services/categories";
import { listTransactions, type TransactionRow as Row } from "@/lib/services/transaction-list";
import { cn } from "@/lib/utils";
import { parseHistoryFilters, toHistoryQuery, type HistoryFilters as Filters } from "@/lib/validation/history";
import { HistoryFilters } from "./history-filters";
import { MonthPicker } from "./month-picker";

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
  const user = await requireAuth();
  const today = todayInWITA();
  const filters = parseHistoryFilters(await searchParams, today);
  const [rows, accounts, categories] = await Promise.all([
    listTransactions(user.id, filters),
    listAccounts(user.id),
    listCategories(user.id),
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

  // Transaksi tidak boleh sebelum saldo awal akun, jadi bulan paling awal yang
  // mungkin punya data adalah bulan saldo awal akun tertua.
  const currentMonth = today.slice(0, 7);
  const oldest = accounts.reduce((min, a) => (a.openingDate < min ? a.openingDate : min), today);
  const minMonth = [oldest.slice(0, 7), filters.month].sort()[0];

  return (
    <>
      <MonthNav filters={filters} currentMonth={currentMonth} minMonth={minMonth} />
      <HistoryFilters filters={filters} accountOptions={accountOptions} categoryOptions={categoryOptions}>
        <TransactionList
          rows={rows}
          filtered={!!(filters.accountId || filters.categoryId || filters.type)}
          month={filters.month}
        />
      </HistoryFilters>
      {rows.length > 0 && (
        // Tautan biasa (<a download>), bukan <Link>: tujuannya file dari Route Handler, bukan halaman.
        <a
          href={`/ekspor/transaksi?${toHistoryQuery(filters)}`}
          download
          className="mx-auto mt-2 flex h-11 w-fit items-center gap-2 rounded-xl px-4 text-sm font-medium text-muted-foreground active:bg-muted"
        >
          <Download className="size-4" aria-hidden />
          Unduh CSV {filters.accountId || filters.categoryId || filters.type ? "(sesuai filter)" : "bulan ini"}
        </a>
      )}
    </>
  );
}

/**
 * Pindah bulan: panah ‹ › untuk bulan sebelah, atau ketuk judul bulan untuk
 * memilih tahun dan bulan mana pun. Filter lain ikut terbawa di URL.
 */
function MonthNav({
  filters,
  currentMonth,
  minMonth,
}: {
  filters: Filters;
  currentMonth: string;
  minMonth: string;
}) {
  const href = (month: string) => `/riwayat?${toHistoryQuery({ ...filters, month })}`;
  const arrow = "flex size-11 items-center justify-center rounded-xl active:bg-muted";
  const disabledArrow = cn(arrow, "text-muted-foreground/40");

  return (
    <div className="mb-5 flex items-center justify-between rounded-2xl border bg-background p-1.5">
      {filters.month <= minMonth ? (
        <span className={disabledArrow} aria-hidden>
          <ChevronLeft className="size-5" />
        </span>
      ) : (
        <Link href={href(addMonths(filters.month, -1))} className={arrow} aria-label="Bulan sebelumnya">
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
      )}
      <MonthPicker filters={filters} currentMonth={currentMonth} minMonth={minMonth} />
      {filters.month >= currentMonth ? (
        <span className={disabledArrow} aria-hidden>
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
      <MonthSummary income={sum("income")} expense={sum("expense")} />

      {[...days].map(([date, dayRows]) => (
        <ListSection key={date} title={formatHari(date)}>
          {dayRows.map((t) => (
            <TransactionRow key={t.id} t={t} showDate={false} href={`/riwayat/${t.id}`} />
          ))}
        </ListSection>
      ))}
    </>
  );
}

/**
 * Pemasukan vs pengeluaran: dua angka, satu bar yang dibagi sebanding nominal
 * (hijau = masuk, merah = keluar), dan selisihnya. Angka memakai warna teks
 * biasa; warna hanya pada titik dan bar, jadi tetap terbaca tanpa warna.
 */
function MonthSummary({ income, expense }: { income: number; expense: number }) {
  const net = income - expense;
  const empty = income === 0 && expense === 0;

  return (
    <section aria-label="Ringkasan" className="mb-7 rounded-2xl border bg-background p-4">
      <dl className="flex justify-between gap-4">
        <div>
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden />
            Pemasukan
          </dt>
          <dd className="mt-0.5 text-lg font-semibold tabular-nums">{formatRupiah(income)}</dd>
        </div>
        <div className="text-right">
          <dt className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-red-500" aria-hidden />
            Pengeluaran
          </dt>
          <dd className="mt-0.5 text-lg font-semibold tabular-nums">{formatRupiah(expense)}</dd>
        </div>
      </dl>

      {/* flex-grow sebanding nominal: bar hijau dan merah berbagi lebar sesuai porsinya. */}
      <div className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        {!empty && income > 0 && <div className="bg-emerald-500" style={{ flexGrow: income }} />}
        {!empty && expense > 0 && <div className="bg-red-500" style={{ flexGrow: expense }} />}
      </div>

      <p className="mt-3 flex justify-between border-t pt-3 text-sm">
        <span className="text-muted-foreground">Selisih</span>
        <span className={cn("font-semibold tabular-nums", net >= 0 ? "text-emerald-700" : "text-red-600")}>
          {net > 0 ? "+" : ""}
          {formatRupiah(net)}
        </span>
      </p>
    </section>
  );
}
