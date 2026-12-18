"use client";

import { useActionState, useState } from "react";
import { FormField, invalidProps } from "@/components/form-field";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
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
  submitLabel: string;
};

export function AccountForm({ action, initial, submitLabel }: Props) {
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
          className="h-10"
          {...invalidProps("name", errors.name)}
        />
      </FormField>

      <FormField id="type" label="Jenis" errors={errors.type}>
        <NativeSelect
          id="type"
          name="type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="w-full [&_select]:h-10"
          {...invalidProps("type", errors.type)}
        >
          {ACCOUNT_TYPES.map((t) => (
            <NativeSelectOption key={t} value={t}>
              {ACCOUNT_TYPE_LABELS[t]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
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
          className="h-10"
          {...invalidProps("openingAmount", errors.openingAmount)}
        />
      </FormField>

      <FormField
        id="openingDate"
        label="Tanggal saldo awal"
        hint="Transaksi dihitung mulai tanggal ini."
        errors={errors.openingDate}
      >
        <Input
          id="openingDate"
          name="openingDate"
          type="date"
          defaultValue={values.openingDate}
          required
          className="h-10"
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
