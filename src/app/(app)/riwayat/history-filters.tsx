"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormSelect, type SelectOption } from "@/components/form-select";
import type { TransactionType } from "@/db/schema";
import { cn } from "@/lib/utils";
import { toHistoryQuery, type HistoryFilters } from "@/lib/validation/history";

const ALL = "all";
// Tiga filter berbagi satu baris di layar HP, jadi teksnya dibuat lebih kecil
// (text-sm juga di HP) dan padding dirapatkan. Saat tidak memfilter, tombol
// cukup menampilkan "Akun"/"Pos"/"Jenis" (triggerLabel); nama panjang terpotong "…".
const FILTER_CLASS =
  "gap-1 px-2.5 text-sm *:data-[slot=select-value]:block *:data-[slot=select-value]:truncate";

const TYPE_OPTIONS: SelectOption[] = [
  { value: ALL, label: "Semua jenis", triggerLabel: "Jenis" },
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
  { value: "transfer", label: "Transfer" },
  { value: "adjustment", label: "Penyesuaian" },
];

type Props = {
  filters: HistoryFilters;
  accountOptions: SelectOption[];
  categoryOptions: SelectOption[];
  /** Daftar transaksi; diredupkan selama hasil filter baru dimuat. */
  children: React.ReactNode;
};

/**
 * Filter tidak disimpan di state React, tapi di URL. Memilih filter hanya
 * mengganti URL (router.replace); server lalu merender ulang daftar sesuai
 * searchParams yang baru. useTransition memberi `isPending` selama menunggu.
 */
export function HistoryFilters({ filters, accountOptions, categoryOptions, children }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function update(patch: Partial<HistoryFilters>) {
    const query = toHistoryQuery({ ...filters, ...patch });
    startTransition(() => router.replace(`/riwayat?${query}`, { scroll: false }));
  }

  const toId = (value: string) => (value === ALL ? null : Number(value));

  return (
    <>
      <div className="mb-6 grid grid-cols-3 gap-2.5">
        <FormSelect
          id="filter-akun"
          name="akun"
          aria-label="Filter akun"
          className={FILTER_CLASS}
          placeholder="Akun"
          value={filters.accountId ? String(filters.accountId) : ALL}
          onValueChange={(v) => update({ accountId: toId(v) })}
          options={[{ value: ALL, label: "Semua akun", triggerLabel: "Akun" }, ...accountOptions]}
        />
        <FormSelect
          id="filter-pos"
          name="pos"
          aria-label="Filter pos"
          className={FILTER_CLASS}
          placeholder="Pos"
          value={filters.categoryId ? String(filters.categoryId) : ALL}
          onValueChange={(v) => update({ categoryId: toId(v) })}
          options={[{ value: ALL, label: "Semua pos", triggerLabel: "Pos" }, ...categoryOptions]}
        />
        <FormSelect
          id="filter-jenis"
          name="jenis"
          aria-label="Filter jenis"
          className={FILTER_CLASS}
          placeholder="Jenis"
          value={filters.type ?? ALL}
          onValueChange={(v) => update({ type: v === ALL ? null : (v as TransactionType) })}
          options={TYPE_OPTIONS}
        />
      </div>

      <div
        aria-busy={isPending}
        className={cn("transition-opacity", isPending && "opacity-50 motion-reduce:opacity-70")}
      >
        {children}
      </div>
    </>
  );
}
