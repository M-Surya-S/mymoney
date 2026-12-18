"use client";

import { useActionState, useState } from "react";
import { createTransferAction } from "@/app/actions/transactions";
import { DatePicker } from "@/components/date-picker";
import { FormField, invalidProps } from "@/components/form-field";
import { FormSelect } from "@/components/form-select";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/form-state";
import { accountOptions, type AccountOption } from "./income-expense-form";
import { SuccessMessage } from "./success-message";

type Props = {
  accounts: AccountOption[];
  today: string;
};

type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

/** Dipakai untuk transfer baru (default) maupun edit (`action` + `initialValues`). */
export function TransferForm({
  action = createTransferAction,
  initialValues,
  submitLabel = "Simpan transfer",
  ...props
}: Props & { action?: FormAction; initialValues?: Record<string, string>; submitLabel?: string }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {
    values: initialValues,
  });

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {state.success && <SuccessMessage>{state.success}</SuccessMessage>}

      {/* Sama seperti form pemasukan/pengeluaran: `key` baru setelah tersimpan
          mengosongkan nominal, biaya admin, dan catatan. */}
      <Fields key={state.savedId ?? "new"} state={state} {...props} />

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

function Fields({ state, accounts, today }: Props & { state: FormState }) {
  const values = state.values ?? {};
  const errors = state.errors ?? {};
  const cleared = state.savedId !== undefined;

  // Akun asal dan tujuan disimpan di state (controlled) karena saling
  // bergantung: akun asal tidak ditawarkan lagi sebagai tujuan.
  const [fromId, setFromId] = useState(values.fromAccountId ?? "");
  const [toId, setToId] = useState(values.toAccountId ?? "");
  const options = accountOptions(accounts);

  return (
    <>
      <FormField id="amount" label="Nominal" errors={errors.amount}>
        <MoneyInput
          id="amount"
          name="amount"
          defaultValue={cleared ? "" : values.amount}
          autoFocus
          required
          className="h-12 text-lg"
          {...invalidProps("amount", errors.amount)}
        />
      </FormField>

      <FormField id="fromAccountId" label="Dari akun" errors={errors.fromAccountId}>
        <FormSelect
          id="fromAccountId"
          name="fromAccountId"
          placeholder="Pilih akun asal"
          value={fromId}
          onValueChange={(next) => {
            setFromId(next);
            if (next === toId) setToId("");
          }}
          required
          options={options}
          {...invalidProps("fromAccountId", errors.fromAccountId)}
        />
      </FormField>

      <FormField id="toAccountId" label="Ke akun" errors={errors.toAccountId}>
        <FormSelect
          id="toAccountId"
          name="toAccountId"
          placeholder="Pilih akun tujuan"
          value={toId}
          onValueChange={setToId}
          required
          options={options.filter((o) => o.value !== fromId)}
          {...invalidProps("toAccountId", errors.toAccountId)}
        />
      </FormField>

      <FormField
        id="fee"
        label="Biaya admin (opsional)"
        hint="Kosongkan kalau gratis. Dicatat sebagai pengeluaran pos Biaya admin dari akun asal."
        errors={errors.fee}
      >
        <MoneyInput
          id="fee"
          name="fee"
          defaultValue={cleared ? "" : values.fee}
          className="h-11"
          {...invalidProps("fee", errors.fee)}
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
          defaultValue={cleared ? "" : values.note}
          maxLength={255}
          placeholder="Misal: menabung"
          className="h-11"
          {...invalidProps("note", errors.note)}
        />
      </FormField>
    </>
  );
}
