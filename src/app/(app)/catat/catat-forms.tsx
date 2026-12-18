"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { IncomeExpenseForm, type AccountOption, type CategoryOption } from "./income-expense-form";
import { TransferForm } from "./transfer-form";

type Mode = "expense" | "income" | "transfer";

const MODES: { value: Mode; label: string }[] = [
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
  { value: "transfer", label: "Transfer" },
];

type Props = {
  accounts: AccountOption[];
  categories: CategoryOption[];
  today: string;
};

/**
 * Halaman Catat punya dua form dengan Server Action berbeda. State `mode`
 * di sini menentukan form mana yang tampil. `key={mode}` membuat React
 * memasang ulang form saat jenis berganti, jadi isian dan pesannya bersih.
 */
export function CatatForms({ accounts, categories, today }: Props) {
  const [mode, setMode] = useState<Mode>("expense");

  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Jenis transaksi" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={mode === m.value}
            onClick={() => setMode(m.value)}
            className={cn(
              "flex h-10 items-center justify-center rounded-lg text-sm font-medium text-muted-foreground outline-none",
              "focus-visible:ring-3 focus-visible:ring-ring/50",
              mode === m.value && "bg-background text-foreground shadow-sm",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === "transfer" ? (
        <TransferForm key="transfer" accounts={accounts} today={today} />
      ) : (
        <IncomeExpenseForm
          key={mode}
          type={mode}
          accounts={accounts}
          categories={categories}
          today={today}
        />
      )}
    </div>
  );
}
