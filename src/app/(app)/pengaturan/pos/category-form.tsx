"use client";

import { useActionState } from "react";
import { FormField, invalidProps } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { CATEGORY_KINDS, type CategoryKind } from "@/db/schema";
import type { FormState } from "@/lib/form-state";
import { CATEGORY_KIND_LABELS } from "@/lib/labels";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initial: { name: string; kind: CategoryKind };
  /** Jenis hanya bisa dipilih saat membuat pos baru. */
  kindEditable: boolean;
  submitLabel: string;
};

export function CategoryForm({ action, initial, kindEditable, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = { ...initial, ...state.values };
  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <FormField id="name" label="Nama pos" errors={errors.name}>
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

      {kindEditable ? (
        <FormField id="kind" label="Jenis" errors={errors.kind}>
          <NativeSelect
            id="kind"
            name="kind"
            defaultValue={values.kind}
            className="w-full [&_select]:h-10"
            {...invalidProps("kind", errors.kind)}
          >
            {CATEGORY_KINDS.map((k) => (
              <NativeSelectOption key={k} value={k}>
                {CATEGORY_KIND_LABELS[k]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </FormField>
      ) : (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Jenis</span>
          <span className="text-sm text-muted-foreground">
            {CATEGORY_KIND_LABELS[initial.kind]} (tidak bisa diubah)
          </span>
        </div>
      )}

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
