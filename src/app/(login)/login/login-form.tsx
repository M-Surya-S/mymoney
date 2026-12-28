"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";
import { FormField, invalidProps } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/form-state";

const initialState: FormState = {};

export function LoginForm() {
  // useActionState menghubungkan form ke Server Action: `state` berisi hasil
  // terakhir (pesan error dan username), `pending` true selama action berjalan.
  const [state, formAction, pending] = useActionState(login, initialState);
  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormField id="username" label="Username" errors={errors.username}>
        {/* React mengosongkan form setelah action selesai. defaultValue dari
            `state` mengisi username lagi; password sengaja dibiarkan kosong. */}
        <Input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          required
          defaultValue={state.values?.username}
          {...invalidProps("username", errors.username)}
        />
      </FormField>
      <FormField id="password" label="Password" errors={errors.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          {...invalidProps("password", errors.password)}
        />
      </FormField>
      {state.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Memeriksa…" : "Masuk"}
      </Button>
    </form>
  );
}
