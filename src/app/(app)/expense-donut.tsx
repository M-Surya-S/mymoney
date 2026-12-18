"use client";

import { useState } from "react";
import { formatRupiah } from "@/lib/money";
import { cn } from "@/lib/utils";

export type DonutSegment = { key: string; name: string; total: number; color: string };

// Donat dari SVG biasa: setiap pos adalah lingkaran yang hanya digambar
// sebagian lewat stroke-dasharray (panjang garis, lalu celah), lalu digeser
// dengan stroke-dashoffset ke posisi awalnya. Tanpa library grafik.
const RADIUS = 40;
const STROKE = 14;
const STROKE_ACTIVE = 18; // pos terpilih tampil lebih tebal
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 1.5; // celah antar pos, dalam satuan viewBox

/**
 * Donat + legenda pengeluaran per pos. Mengetuk bagian donat atau baris
 * legenda menyorot pos itu: pos lain memudar dan angka di tengah donat
 * berganti ke pos terpilih. Ketuk lagi untuk kembali ke total.
 */
export function ExpenseDonut({ segments, total }: { segments: DonutSegment[]; total: number }) {
  // Satu-satunya state: key pos yang disorot (null = tidak ada).
  const [selected, setSelected] = useState<string | null>(null);
  const toggle = (key: string) => setSelected((current) => (current === key ? null : key));

  const active = segments.find((s) => s.key === selected) ?? null;
  const percent = (n: number) => Math.round((n / total) * 100);

  const gap = segments.length > 1 ? GAP : 0;
  // Panjang busur tiap pos dan titik mulainya (jumlah busur sebelumnya).
  const arcs = segments.map((s) => (s.total / total) * CIRCUMFERENCE);
  const starts = arcs.map((_, i) => arcs.slice(0, i).reduce((sum, a) => sum + a, 0));

  return (
    <>
      <div className="relative mx-auto mt-3 size-44">
        {/* -rotate-90: lingkaran SVG mulai dari arah jam 3, diputar supaya mulai dari jam 12. */}
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="var(--color-muted)" strokeWidth={STROKE} />
          {segments.map((s, i) => {
            const visible = Math.max(arcs[i] - gap, 0.5);
            const isActive = s.key === selected;
            return (
              <circle
                key={s.key}
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                stroke={s.color}
                strokeDasharray={`${visible} ${CIRCUMFERENCE - visible}`}
                strokeDashoffset={-starts[i]}
                onClick={() => toggle(s.key)}
                className="cursor-pointer transition-[opacity,stroke-width] duration-200 motion-reduce:transition-none"
                style={{
                  strokeWidth: isActive ? STROKE_ACTIVE : STROKE,
                  opacity: selected === null || isActive ? 1 : 0.25,
                }}
              />
            );
          })}
        </svg>

        {/* Angka di tengah: total, atau pos yang sedang disorot. pointer-events-none
            supaya ketukan tetap sampai ke donat di belakangnya. */}
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
          aria-live="polite"
        >
          <span className="max-w-24 truncate text-xs text-muted-foreground">{active ? active.name : "Total"}</span>
          <span className="text-base font-semibold tabular-nums">{formatRupiah(active ? active.total : total)}</span>
          {active && <span className="text-xs text-muted-foreground tabular-nums">{percent(active.total)}%</span>}
        </div>
      </div>

      {/* Legenda sekaligus tabel angka, jadi warna tidak menjadi satu-satunya penanda.
          Barisnya berupa tombol, jadi pos juga bisa dipilih lewat keyboard. */}
      <ul className="mt-4 flex flex-col gap-0.5 text-sm">
        {segments.map((s) => {
          const isActive = s.key === selected;
          return (
            <li key={s.key}>
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => toggle(s.key)}
                className={cn(
                  "-mx-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded-lg px-2 py-1.5 text-left outline-none transition-[background-color,opacity] duration-200",
                  "focus-visible:ring-3 focus-visible:ring-ring/50",
                  isActive && "bg-muted font-medium",
                  selected !== null && !isActive && "opacity-50",
                )}
              >
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                <span className="tabular-nums">{formatRupiah(s.total)}</span>
                <span className="w-9 text-right text-xs text-muted-foreground tabular-nums">
                  {percent(s.total)}%
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
