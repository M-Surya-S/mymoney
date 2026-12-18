"use client";

import { useState } from "react";
import { id as localeId } from "date-fns/locale";
import { CalendarDays } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { addDays, formatTanggal } from "@/lib/date";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  name: string;
  defaultValue: string;
  /** Hari ini (WITA) dari server, "YYYY-MM-DD". */
  today: string;
  /** Batas tanggal paling akhir yang boleh dipilih. */
  max?: string;
  /** Tampilkan chip "Hari ini" dan "Kemarin". Default true. */
  showShortcuts?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

// Kalender bekerja dengan Date lokal browser; tanggal "YYYY-MM-DD" dibangun
// dari komponen y/m/d supaya tidak bergeser karena zona waktu.
const toDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const toIso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/**
 * Pilih tanggal lewat kalender. Dengan `showShortcuts`, ada chip "Hari ini"
 * dan "Kemarin" untuk 1 tap; tanpa itu, hanya satu tombol berisi tanggal.
 */
export function DatePicker({
  id,
  name,
  defaultValue,
  today,
  max,
  showShortcuts = true,
  ...aria
}: Props) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const yesterday = addDays(today, -1);
  const isOther = value !== today && value !== yesterday;

  return (
    <div className="flex gap-2" role="group" {...aria}>
      {/* Nilai yang terkirim bersama form. */}
      <input type="hidden" name={name} value={value} />

      {showShortcuts && (
        <>
          <Chip active={value === today} onClick={() => setValue(today)}>
            Hari ini
          </Chip>
          <Chip active={value === yesterday} onClick={() => setValue(yesterday)}>
            Kemarin
          </Chip>
        </>
      )}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          render={
            showShortcuts ? (
              <Chip active={isOther} className="flex-1 gap-1.5">
                <CalendarDays className="size-4" aria-hidden />
                {isOther ? formatTanggal(value) : "Pilih tanggal"}
              </Chip>
            ) : (
              // Tampil seperti kolom input biasa, berisi tanggal terpilih.
              <button
                type="button"
                className="flex h-11 w-full items-center justify-between rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
              >
                {formatTanggal(value)}
                <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
              </button>
            )
          }
        />
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            mode="single"
            locale={localeId}
            selected={toDate(value)}
            defaultMonth={toDate(value)}
            disabled={max ? { after: toDate(max) } : undefined}
            onSelect={(date) => {
              if (!date) return;
              setValue(toIso(date));
              setOpen(false);
            }}
            className="[--cell-size:--spacing(10)]"
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

function Chip({
  active,
  className,
  ...props
}: React.ComponentProps<"button"> & { active: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex h-11 items-center justify-center rounded-lg border px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none",
        "focus-visible:ring-3 focus-visible:ring-ring/50",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-background text-foreground active:bg-muted",
        className,
      )}
      {...props}
    />
  );
}
