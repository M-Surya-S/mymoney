"use client";

import { useActionState, useState } from "react";
import { DatePicker } from "@/components/date-picker";
import { FormField, invalidProps } from "@/components/form-field";
import { FormSelect } from "@/components/form-select";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ACCOUNT_TYPES, type AccountType } from "@/db/schema";
import type { FormState } from "@/lib/form-state";
import { ACCOUNT_TYPE_LABELS } from "@/lib/labels";

export type AccountFormValues = {
  name: string;
  type: AccountType;
  /** Nominal positif; untuk paylater berarti sisa utang. */
  openingAmount: string;
  openingDate: string;
};

type Props = {
  // Server Action dikirim dari Server Component sebagai prop.
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initial: AccountFormValues;
  /** Hari ini (WITA) dari server, untuk pemilih tanggal. */
  today: string;
  submitLabel: string;
};

export function AccountForm({ action, initial, today, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  // Jenis akun disimpan di state karena label nominal ikut berubah.
  const [type, setType] = useState<string>(state.values?.type ?? initial.type);
  const values = { ...initial, ...state.values };
  const errors = state.errors ?? {};
  const isPaylater = type === "paylater";

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <FormField id="name" label="Nama akun" errors={errors.name}>
        <Input
          id="name"
          name="name"
          defaultValue={values.name}
          maxLength={50}
          required
          className="h-11"
          {...invalidProps("name", errors.name)}
        />
      </FormField>

      <FormField id="type" label="Jenis" errors={errors.type}>
        <FormSelect
          id="type"
          name="type"
          placeholder="Pilih jenis"
          value={type}
          onValueChange={setType}
          required
          options={ACCOUNT_TYPES.map((t) => ({ value: t, label: ACCOUNT_TYPE_LABELS[t] }))}
          {...invalidProps("type", errors.type)}
        />
      </FormField>

      <FormField
        id="openingAmount"
        label={isPaylater ? "Sisa utang awal" : "Saldo awal"}
        hint={isPaylater ? "Isi angka positif. Disimpan sebagai utang (saldo negatif)." : undefined}
        errors={errors.openingAmount}
      >
        <MoneyInput
          id="openingAmount"
          name="openingAmount"
          defaultValue={values.openingAmount}
          required
          className="h-11"
          {...invalidProps("openingAmount", errors.openingAmount)}
        />
      </FormField>

      <FormField
        id="openingDate"
        label="Tanggal saldo awal"
        hint="Transaksi dihitung mulai tanggal ini."
        errors={errors.openingDate}
      >
        <DatePicker
          id="openingDate"
          name="openingDate"
          defaultValue={values.openingDate}
          today={today}
          max={today}
          showShortcuts={false}
          {...invalidProps("openingDate", errors.openingDate)}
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
