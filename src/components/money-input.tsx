"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { formatThousands } from "@/lib/money";
import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type"> & {
  defaultValue?: string;
};

/**
 * Kolom nominal rupiah: keyboard angka di HP dan pemisah ribuan otomatis.
 * Ini "controlled input": nilainya disimpan di state React, lalu setiap
 * ketikan diformat ulang ("1500000" tampil "1.500.000").
 */
export function MoneyInput({ defaultValue = "", className, ...props }: Props) {
  const [digits, setDigits] = useState(() => defaultValue.replace(/\D/g, ""));

  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
        Rp
      </span>
      <Input
        {...props}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={formatThousands(digits)}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 15);
          setDigits(next);
        }}
        className={cn("pl-9 tabular-nums", className)}
      />
    </div>
  );
}
