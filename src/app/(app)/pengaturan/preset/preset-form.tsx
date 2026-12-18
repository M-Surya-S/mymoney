"use client";

import { useActionState } from "react";
import { accountOptions, type AccountOption, type CategoryOption } from "@/app/(app)/catat/income-expense-form";
import { FormField, invalidProps } from "@/components/form-field";
import { FormSelect } from "@/components/form-select";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/form-state";
import { CATEGORY_KIND_LABELS } from "@/lib/labels";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initial: { name: string; categoryId: string; accountId: string; amount: string };
  accounts: AccountOption[];
  categories: CategoryOption[];
  submitLabel: string;
};

export function PresetForm({ action, initial, accounts, categories, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  // Setelah error, isian terakhir dari Server Action menggantikan isian awal.
  const values = { ...initial, ...state.values };
  const errors = state.errors ?? {};

  // Pos dikelompokkan per jenis (pengeluaran dulu, karena paling sering);
  // jenis transaksi dari preset ikut pos-nya.
  const categoryOptions = (["expense", "income"] as const).flatMap((kind) =>
    categories
      .filter((c) => c.kind === kind)
      .map((c) => ({ value: String(c.id), label: c.name, group: CATEGORY_KIND_LABELS[kind] })),
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <FormField id="name" label="Nama tombol" errors={errors.name}>
        <Input
          id="name"
          name="name"
          defaultValue={values.name}
          maxLength={50}
          required
          placeholder="Misal: Tahu"
          className="h-11"
          {...invalidProps("name", errors.name)}
        />
      </FormField>

      <FormField id="categoryId" label="Pos" errors={errors.categoryId}>
        <FormSelect
          id="categoryId"
          name="categoryId"
          placeholder="Pilih pos"
          defaultValue={values.categoryId}
          required
          options={categoryOptions}
          {...invalidProps("categoryId", errors.categoryId)}
        />
      </FormField>

      <FormField id="accountId" label="Akun" errors={errors.accountId}>
        <FormSelect
          id="accountId"
          name="accountId"
          placeholder="Pilih akun"
          defaultValue={values.accountId}
          required
          options={accountOptions(accounts)}
          {...invalidProps("accountId", errors.accountId)}
        />
      </FormField>

      <FormField
        id="amount"
        label="Nominal (opsional)"
        errors={errors.amount}
        hint="Kosongkan kalau nominalnya berubah-ubah; nanti diisi saat mencatat."
      >
        <MoneyInput
          id="amount"
          name="amount"
          defaultValue={values.amount}
          className="h-11"
          {...invalidProps("amount", errors.amount)}
        />
      </FormField>

      {state.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}

      <Button type="submit" size="lg" className="h-11" disabled={pending}>
        {pending ? "Menyimpan…" : submitLabel}
      </Button>
    </form>
  );
}
