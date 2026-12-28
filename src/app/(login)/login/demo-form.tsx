"use client";

import { useActionState } from "react";
import { startDemo } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";

/**
 * Form kedua di halaman login. Setiap <form> punya Server Action dan `state`
 * sendiri, jadi menekan "Coba demo" tidak ikut memeriksa kolom username dan
 * password, dan pesan errornya tidak tercampur.
 */
export function DemoForm() {
  const [state, formAction, pending] = useActionState(startDemo, {});

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <Button type="submit" variant="outline" size="lg" disabled={pending}>
        {pending ? "Menyiapkan demo…" : "Coba demo"}
      </Button>
      {state.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
      <p className="text-center text-xs text-muted-foreground">
        Data fiktif, tanpa password. Berlaku 12 jam.
      </p>
    </form>
  );
}
