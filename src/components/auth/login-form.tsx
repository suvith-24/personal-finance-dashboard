"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { FormField, describedBy } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialFormState, type FormState } from "@/lib/form-state";
import { type LoginField } from "@/lib/validations/auth";
import { demoLoginAction, loginAction } from "@/server/actions/auth.actions";
import { PasswordInput } from "./password-input";

type LoginFormProps = {
  /** Where to go after signing in (validated again on the server). */
  next?: string;
};

export function LoginForm({ next }: LoginFormProps) {
  const [state, formAction, pending] = useActionState<FormState<LoginField>, FormData>(
    loginAction,
    initialFormState,
  );
  const [demoState, demoAction, demoPending] = useActionState<FormState, FormData>(
    demoLoginAction,
    initialFormState,
  );
  const errors = state.fieldErrors ?? {};
  const formError = state.status === "error" && !state.fieldErrors ? state.message : undefined;
  const busy = pending || demoPending;

  return (
    <div className="grid gap-6">
      {formError ? <Alert variant="error" title={formError} /> : null}
      {demoState.status === "error" ? <Alert variant="error" title={demoState.message} /> : null}

      <form action={formAction} className="grid gap-4" noValidate>
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <FormField id="email" label="Email" error={errors.email?.[0]}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            defaultValue={state.values?.email}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={describedBy("email", errors.email?.[0])}
            required
          />
        </FormField>
        <FormField id="password" label="Password" error={errors.password?.[0]}>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={describedBy("password", errors.password?.[0])}
            required
          />
        </FormField>
        <SubmitButton
          className="w-full"
          pending={pending}
          disabled={busy}
          pendingText="Signing in…"
        >
          Sign in
        </SubmitButton>
      </form>

      <div className="relative text-center text-xs text-muted-foreground">
        <span className="absolute inset-x-0 top-1/2 h-px bg-border" aria-hidden="true" />
        <span className="relative bg-background px-2">or</span>
      </div>

      <form action={demoAction}>
        <SubmitButton
          variant="outline"
          className="w-full"
          pending={demoPending}
          disabled={busy}
          pendingText="Opening demo…"
        >
          <Sparkles />
          Explore with the demo account
        </SubmitButton>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Create one
        </Link>
      </p>
    </div>
  );
}
