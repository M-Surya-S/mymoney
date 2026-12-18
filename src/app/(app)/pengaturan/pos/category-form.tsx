"use client";

import { useActionState } from "react";
import { FormField, invalidProps } from "@/components/form-field";
import { FormSelect } from "@/components/form-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
          className="h-11"
          {...invalidProps("name", errors.name)}
        />
      </FormField>

      {kindEditable ? (
        <FormField id="kind" label="Jenis" errors={errors.kind}>
          <FormSelect
            id="kind"
            name="kind"
            placeholder="Pilih jenis"
            defaultValue={values.kind}
            required
            options={CATEGORY_KINDS.map((k) => ({ value: k, label: CATEGORY_KIND_LABELS[k] }))}
            {...invalidProps("kind", errors.kind)}
          />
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
