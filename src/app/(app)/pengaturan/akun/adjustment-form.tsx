"use client";

import { useActionState } from "react";
import { SuccessMessage } from "@/app/(app)/catat/success-message";
import { FormField, invalidProps } from "@/components/form-field";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/form-state";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  /** Paylater diisi sebagai sisa utang, bukan saldo. */
  isDebt: boolean;
};

/**
 * Form penyesuaian saldo. Setelah tersimpan, Server Action memanggil
 * revalidatePath, jadi saldo di halaman (Server Component) ikut diperbarui,
 * sedangkan pesan berhasil datang dari state useActionState.
 */
export function AdjustmentForm({ action, isDebt }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values ?? {};
  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.success && <SuccessMessage>{state.success}</SuccessMessage>}

      {/* `key` baru setelah tersimpan mengosongkan isian. */}
      <div key={state.savedId ?? "new"} className="flex flex-col gap-4">
        <FormField
          id="actualAmount"
          label={isDebt ? "Sisa utang asli sekarang" : "Saldo asli sekarang"}
          errors={errors.actualAmount}
          hint="Lihat di aplikasi bank/e-wallet, atau hitung uang tunai."
        >
          <MoneyInput
            id="actualAmount"
            name="actualAmount"
            defaultValue={values.actualAmount}
            required
            className="h-11"
            {...invalidProps("actualAmount", errors.actualAmount)}
          />
        </FormField>

        <FormField id="adjustmentNote" label="Catatan (opsional)" errors={errors.note}>
          <Input
            id="adjustmentNote"
            name="note"
            defaultValue={values.note}
            maxLength={255}
            placeholder="Misal: lupa catat parkir"
            className="h-11"
          />
        </FormField>
      </div>

      {state.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}

      <Button type="submit" variant="outline" size="lg" className="h-11" disabled={pending}>
        {pending ? "Menyimpan…" : "Sesuaikan saldo"}
      </Button>
    </form>
  );
}
