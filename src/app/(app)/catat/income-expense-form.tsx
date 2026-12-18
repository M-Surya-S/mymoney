"use client";

import { useActionState, useState } from "react";
import { CircleCheck } from "lucide-react";
import { createIncomeExpenseAction } from "@/app/actions/transactions";
import { DatePicker } from "@/components/date-picker";
import { FormField, invalidProps } from "@/components/form-field";
import { FormSelect } from "@/components/form-select";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ACCOUNT_TYPES, type AccountType, type CategoryKind } from "@/db/schema";
import type { FormState } from "@/lib/form-state";
import { ACCOUNT_TYPE_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";

export type AccountOption = { id: number; name: string; type: AccountType };
export type CategoryOption = { id: number; name: string; kind: CategoryKind };

type Props = {
  accounts: AccountOption[];
  categories: CategoryOption[];
  today: string;
};

export function IncomeExpenseForm({ accounts, categories, today }: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    createIncomeExpenseAction,
    {},
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {state.success && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          <CircleCheck className="size-4 shrink-0" aria-hidden />
          {state.success}
        </p>
      )}

      {/* `key` berganti setiap kali tersimpan, sehingga React membuat ulang
          kolom-kolom ini: nominal, pos, dan catatan kembali kosong. */}
      <Fields
        key={state.savedId ?? "new"}
        state={state}
        accounts={accounts}
        categories={categories}
        today={today}
      />

      {state.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}

      <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
        {pending ? "Menyimpan…" : "Simpan"}
      </Button>
    </form>
  );
}

function Fields({ state, accounts, categories, today }: Props & { state: FormState }) {
  const values = state.values ?? {};
  const errors = state.errors ?? {};
  const [type, setType] = useState<CategoryKind>(values.type === "income" ? "income" : "expense");
  // Pilihan pos bergantung pada jenis, jadi disimpan di state (controlled).
  const [categoryId, setCategoryId] = useState(state.savedId ? "" : (values.categoryId ?? ""));
  const visibleCategories = categories.filter((c) => c.kind === type);

  return (
    <>
      <TypeToggle
        value={type}
        onChange={(next) => {
          setType(next);
          setCategoryId("");
        }}
      />

      <FormField id="amount" label="Nominal" errors={errors.amount}>
        <MoneyInput
          id="amount"
          name="amount"
          defaultValue={state.savedId ? "" : values.amount}
          autoFocus
          required
          className="h-12 text-lg"
          {...invalidProps("amount", errors.amount)}
        />
      </FormField>

      <FormField id="accountId" label="Akun" errors={errors.accountId}>
        <FormSelect
          id="accountId"
          name="accountId"
          placeholder="Pilih akun"
          defaultValue={values.accountId ?? ""}
          required
          // Diurutkan per jenis akun supaya grup Bank, E-wallet, dst. berurutan.
          options={ACCOUNT_TYPES.flatMap((t) =>
            accounts
              .filter((a) => a.type === t)
              .map((a) => ({ value: String(a.id), label: a.name, group: ACCOUNT_TYPE_LABELS[t] })),
          )}
          {...invalidProps("accountId", errors.accountId)}
        />
      </FormField>

      <FormField id="categoryId" label="Pos" errors={errors.categoryId}>
        <FormSelect
          id="categoryId"
          name="categoryId"
          placeholder="Pilih pos"
          value={categoryId}
          onValueChange={setCategoryId}
          required
          options={visibleCategories.map((c) => ({ value: String(c.id), label: c.name }))}
          {...invalidProps("categoryId", errors.categoryId)}
        />
      </FormField>

      <FormField id="date" label="Tanggal" errors={errors.date}>
        <DatePicker
          id="date"
          name="date"
          defaultValue={values.date ?? today}
          today={today}
          max={today}
          {...invalidProps("date", errors.date)}
        />
      </FormField>

      <FormField id="note" label="Catatan (opsional)" errors={errors.note}>
        <Input
          id="note"
          name="note"
          defaultValue={state.savedId ? "" : values.note}
          maxLength={255}
          placeholder="Misal: tahu, tepung"
          className="h-11"
          {...invalidProps("note", errors.note)}
        />
      </FormField>
    </>
  );
}

const TYPES: { value: CategoryKind; label: string }[] = [
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
];

/** Pilihan jenis berbentuk tombol bersebelahan. Isinya radio button biasa, jadi ikut terkirim di form. */
function TypeToggle({
  value,
  onChange,
}: {
  value: CategoryKind;
  onChange: (value: CategoryKind) => void;
}) {
  return (
    <fieldset className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
      <legend className="sr-only">Jenis transaksi</legend>
      {TYPES.map((t) => (
        <label
          key={t.value}
          className={cn(
            "flex h-10 cursor-pointer items-center justify-center rounded-lg text-sm font-medium text-muted-foreground",
            "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
            value === t.value && "bg-background text-foreground shadow-sm",
          )}
        >
          <input
            type="radio"
            name="type"
            value={t.value}
            checked={value === t.value}
            onChange={() => onChange(t.value)}
            className="sr-only"
          />
          {t.label}
        </label>
      ))}
    </fieldset>
  );
}
