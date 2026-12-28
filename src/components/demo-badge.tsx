"use client";

import { useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { formatSisaWaktu } from "@/lib/date";

/** Bubble "Mode demo" dengan sisa waktu yang terus berjalan. */
export function DemoBadge({ remainingMs }: { remainingMs: number }) {
  // Nilai awalnya dihitung dari prop, bukan dari jam browser, jadi HTML dari
  // server dan render pertama di browser selalu sama.
  const [sisa, setSisa] = useState(() => formatSisaWaktu(remainingMs));

  // useEffect hanya berjalan di browser. Fungsi yang dikembalikannya dipanggil
  // saat komponen hilang, supaya timer lama tidak terus berjalan.
  useEffect(() => {
    const endsAt = Date.now() + remainingMs;
    // Diperiksa setiap detik, tetapi React hanya merender ulang kalau teksnya
    // berubah, yaitu sekali per menit.
    const timer = setInterval(() => setSisa(formatSisaWaktu(endsAt - Date.now())), 1_000);
    return () => clearInterval(timer);
  }, [remainingMs]);

  return (
    <div className="mx-auto flex w-full max-w-md justify-center px-4 pt-3">
      <p className="flex items-center gap-1.5 rounded-full bg-amber-400 px-3.5 py-1.5 text-xs font-medium text-amber-950 shadow-sm">
        <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
        <span>
          <strong className="font-bold">Mode demo</strong> ·{" "}
          {sisa ? `sisa ${sisa}` : "waktu habis"}
        </span>
      </p>
    </div>
  );
}
