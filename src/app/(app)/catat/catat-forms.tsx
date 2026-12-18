"use client";

import { Zap } from "lucide-react";
import { useState } from "react";
import type { QuickPreset } from "@/lib/services/presets";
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
  presets: QuickPreset[];
  today: string;
};

/**
 * Halaman Catat punya dua form dengan Server Action berbeda. State `mode`
 * di sini menentukan form mana yang tampil. `key={mode}` membuat React
 * memasang ulang form saat jenis berganti, jadi isian dan pesannya bersih.
 */
export function CatatForms({ accounts, categories, presets, today }: Props) {
  const [mode, setMode] = useState<Mode>("expense");
  // Preset yang sedang dipakai. Menekan tombol cepat mengisi form dengan
  // akun, pos, catatan, dan nominal (kalau ada) dari preset tersebut.
  const [preset, setPreset] = useState<QuickPreset | null>(null);

  const choosePreset = (p: QuickPreset) => {
    setMode(p.kind);
    setPreset(p);
  };

  return (
    <div className="flex flex-col gap-5">
      {presets.length > 0 && (
        <section aria-labelledby="quick-title" className="flex flex-col gap-2">
          <h2 id="quick-title" className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Zap aria-hidden className="size-3.5" />
            Tombol cepat
          </h2>
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={preset?.id === p.id}
                onClick={() => choosePreset(p)}
                className={cn(
                  "h-9 shrink-0 rounded-full border px-4 text-sm font-medium outline-none",
                  "focus-visible:ring-3 focus-visible:ring-ring/50",
                  preset?.id === p.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background hover:bg-muted",
                )}
              >
                {p.name}
              </button>
            ))}
          </div>
        </section>
      )}

      <div role="group" aria-label="Jenis transaksi" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={mode === m.value}
            onClick={() => {
              setMode(m.value);
              setPreset(null);
            }}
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
        // `key` ikut preset: memilih preset lain memasang ulang form dengan isian
        // barunya, dan kolom nominal (autoFocus) langsung siap diketik.
        <IncomeExpenseForm
          key={`${mode}-${preset?.id ?? "manual"}`}
          type={mode}
          initialValues={
            preset
              ? {
                  type: preset.kind,
                  accountId: String(preset.accountId),
                  categoryId: String(preset.categoryId),
                  amount: preset.amount ? String(preset.amount) : "",
                  note: preset.name,
                  date: today,
                }
              : undefined
          }
          accounts={accounts}
          categories={categories}
          today={today}
        />
      )}
    </div>
  );
}
