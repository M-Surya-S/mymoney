"use client";

import { useActionState } from "react";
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
import { SuccessMessage } from "./success-message";

export type AccountOption = { id: number; name: string; type: AccountType };
export type CategoryOption = { id: number; name: string; kind: CategoryKind };

/** Opsi akun, diurutkan per jenis supaya grup Bank, E-wallet, dst. berurutan. */
export function accountOptions(accounts: AccountOption[]) {
  return ACCOUNT_TYPES.flatMap((t) =>
    accounts
      .filter((a) => a.type === t)
      .map((a) => ({ value: String(a.id), label: a.name, group: ACCOUNT_TYPE_LABELS[t] })),
  );
}

type Props = {
  type: CategoryKind;
  accounts: AccountOption[];
  categories: CategoryOption[];
  today: string;
};

type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

/**
 * Dipakai untuk mencatat baru (default) maupun mengedit: untuk edit, kirim
 * `action` lain dan `initialValues` berisi isian transaksi lama.
 */
export function IncomeExpenseForm({
  action = createIncomeExpenseAction,
  initialValues,
  submitLabel = "Simpan",
  ...props
}: Props & { action?: FormAction; initialValues?: Record<string, string>; submitLabel?: string }) {
  // Isian awal masuk sebagai state awal useActionState, jadi Fields membacanya
  // dari `state.values`, sama seperti isian yang dikembalikan saat ada error.
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {
    values: initialValues,
  });

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {/* Jenis dipilih di luar form (tombol di CatatForms), jadi dikirim lewat hidden input. */}
      <input type="hidden" name="type" value={props.type} />

      {state.success && <SuccessMessage>{state.success}</SuccessMessage>}

      {/* `key` berganti setiap kali tersimpan, sehingga React membuat ulang
          kolom-kolom ini: nominal, pos, dan catatan kembali kosong. */}
      <Fields key={state.savedId ?? "new"} state={state} resetValues={initialValues} {...props} />

      {state.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}

      <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
        {pending ? "Menyimpan…" : submitLabel}
      </Button>
    </form>
  );
}

function Fields({
  state,
  resetValues = {},
  type,
  accounts,
  categories,
  today,
}: Props & { state: FormState; resetValues?: Record<string, string> }) {
  const values = state.values ?? {};
  // Setelah tersimpan, kolom kembali ke isian awal (misalnya dari tombol cepat),
  // jadi preset yang sama bisa langsung dipakai lagi.
  const reset = (field: string) => resetValues[field] ?? "";
  const errors = state.errors ?? {};
  const visibleCategories = categories.filter((c) => c.kind === type);

  return (
    <>
      <FormField id="amount" label="Nominal" errors={errors.amount}>
        <MoneyInput
          id="amount"
          name="amount"
          defaultValue={state.savedId ? reset("amount") : values.amount}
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
          options={accountOptions(accounts)}
          {...invalidProps("accountId", errors.accountId)}
        />
      </FormField>

      <FormField id="categoryId" label="Pos" errors={errors.categoryId}>
        <FormSelect
          id="categoryId"
          name="categoryId"
          placeholder="Pilih pos"
          defaultValue={state.savedId ? reset("categoryId") : (values.categoryId ?? "")}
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
          defaultValue={state.savedId ? reset("note") : values.note}
          maxLength={255}
          placeholder="Misal: tahu, tepung"
          className="h-11"
          {...invalidProps("note", errors.note)}
        />
      </FormField>
    </>
  );
}
