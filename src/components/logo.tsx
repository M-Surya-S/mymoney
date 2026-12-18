import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Simbol MyMoney: huruf "M" yang kaki kanannya naik seperti garis grafik,
 * di dalam kotak hijau (warna yang sama dengan kartu Kekayaan bersih).
 * Bentuknya sama dengan src/app/icon.svg (favicon).
 */
export function LogoMark({ className }: { className?: string }) {
  // useId memberi id unik per pemakaian, supaya gradient tidak bentrok kalau
  // logo tampil lebih dari sekali di satu halaman. Boleh dipakai di Server Component.
  const gradientId = useId();
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8 shrink-0", className)}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#047857" />
          <stop offset="1" stopColor="#134e4a" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${gradientId})`} />
      <path
        d="M8 23V11l7 7 5-5"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20 13l4-4v14"
        fill="none"
        stroke="#6ee7b7"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Simbol + tulisan "MyMoney". */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight">
        My<span className="text-emerald-700 dark:text-emerald-400">Money</span>
      </span>
    </span>
  );
}
