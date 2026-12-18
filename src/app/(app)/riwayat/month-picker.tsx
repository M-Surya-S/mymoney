"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatBulan } from "@/lib/date";
import { cn } from "@/lib/utils";
import { toHistoryQuery, type HistoryFilters } from "@/lib/validation/history";

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

type Props = {
  filters: HistoryFilters;
  /** Bulan berjalan "YYYY-MM": bulan setelahnya tidak bisa dipilih. */
  currentMonth: string;
  /** Bulan paling awal yang punya data (saldo awal akun tertua). */
  minMonth: string;
};

/**
 * Judul bulan yang bisa diketuk: membuka pilihan tahun (‹ 2026 ›) dan 12 bulan.
 * Setiap bulan adalah <Link> biasa, jadi filter lain ikut terbawa di URL.
 */
export function MonthPicker({ filters, currentMonth, minMonth }: Props) {
  const [open, setOpen] = useState(false);
  // Tahun yang sedang ditampilkan di popover (belum tentu tahun terpilih).
  const [year, setYear] = useState(() => Number(filters.month.slice(0, 4)));
  const minYear = Number(minMonth.slice(0, 4));
  const maxYear = Number(currentMonth.slice(0, 4));

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // Setiap kali dibuka, mulai dari tahun bulan yang sedang tampil.
        if (next) setYear(Number(filters.month.slice(0, 4)));
      }}
    >
      <PopoverTrigger className="flex h-11 items-center gap-1.5 rounded-xl px-3 text-base font-semibold outline-none active:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
        {formatBulan(`${filters.month}-01`)}
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="center">
        <div className="mb-3 flex items-center justify-between">
          <YearButton disabled={year <= minYear} onClick={() => setYear(year - 1)} label="Tahun sebelumnya">
            <ChevronLeft className="size-4" aria-hidden />
          </YearButton>
          <span className="font-semibold tabular-nums" aria-live="polite">
            {year}
          </span>
          <YearButton disabled={year >= maxYear} onClick={() => setYear(year + 1)} label="Tahun berikutnya">
            <ChevronRight className="size-4" aria-hidden />
          </YearButton>
        </div>

        <ul className="grid grid-cols-3 gap-1.5">
          {MONTH_LABELS.map((label, i) => {
            const month = `${year}-${String(i + 1).padStart(2, "0")}`;
            const isSelected = month === filters.month;
            const outOfRange = month > currentMonth || month < minMonth;
            const base = "flex h-10 items-center justify-center rounded-lg text-sm";
            return (
              <li key={month}>
                {outOfRange ? (
                  <span className={cn(base, "text-muted-foreground/40")} aria-disabled>
                    {label}
                  </span>
                ) : (
                  <Link
                    href={`/riwayat?${toHistoryQuery({ ...filters, month })}`}
                    onClick={() => setOpen(false)}
                    aria-current={isSelected ? "date" : undefined}
                    className={cn(
                      base,
                      "outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                      isSelected && "bg-primary font-medium text-primary-foreground hover:bg-primary",
                    )}
                  >
                    {label}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function YearButton({
  disabled,
  onClick,
  label,
  children,
}: {
  disabled: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex size-9 items-center justify-center rounded-lg outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
