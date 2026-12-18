"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Bagian yang bisa dibuka-tutup dengan animasi.
 *
 * Tinggi "auto" tidak bisa dianimasikan langsung, jadi isinya dibungkus grid
 * yang barisnya berpindah dari 0fr (tertutup) ke 1fr (setinggi isinya).
 *
 * `summary` dan `children` boleh berasal dari Server Component: komponen
 * client ini hanya mengatur state buka-tutup, isinya tetap dirender di server.
 */
export function Collapsible({
  summary,
  children,
  className,
}: {
  summary: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2.5 px-4 py-3 text-left outline-none active:bg-muted focus-visible:bg-muted"
      >
        {summary}
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-300 motion-reduce:transition-none",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      <div
        id={contentId}
        // inert: isi yang tertutup tidak bisa difokus atau dibaca pembaca layar.
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
