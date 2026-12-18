"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/lib/form-state";

/** Tombol hapus dengan konfirmasi; pesan error dari Server Action tampil di bawahnya. */
export function DeleteButton({
  action,
  label,
  confirmMessage,
}: {
  action: (prev: FormState) => Promise<FormState>;
  label: string;
  confirmMessage: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        // Konfirmasi dulu; kalau dibatalkan, form tidak dikirim.
        if (!window.confirm(confirmMessage)) e.preventDefault();
      }}
      className="flex flex-col gap-2"
    >
      <Button type="submit" variant="destructive" size="lg" className="h-11 w-full" disabled={pending}>
        <Trash2 aria-hidden />
        {pending ? "Menghapus…" : label}
      </Button>
      {state.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
    </form>
  );
}
