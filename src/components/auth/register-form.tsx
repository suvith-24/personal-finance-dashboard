"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { FormField, describedBy } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialFormState, type FormState } from "@/lib/form-state";
import { type RegisterField } from "@/lib/validations/auth";
import { registerAction } from "@/server/actions/auth.actions";
import { PasswordInput } from "./password-input";

const PASSWORD_HINT = "At least 8 characters, including a letter and a number.";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState<FormState<RegisterField>, FormData>(
    registerAction,
    initialFormState,
  );
  const errors = state.fieldErrors ?? {};
  const formError = state.status === "error" && !state.fieldErrors ? state.message : undefined;

  return (
    <div className="grid gap-6">
      {formError ? <Alert variant="error" title={formError} /> : null}

      <form action={formAction} className="grid gap-4" noValidate>
        <FormField id="name" label="Full name" error={errors.name?.[0]}>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            placeholder="Alex Morgan"
            defaultValue={state.values?.name}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describedBy("name", errors.name?.[0])}
            required
          />
        </FormField>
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
        <FormField
          id="password"
          label="Password"
          error={errors.password?.[0]}
          description={PASSWORD_HINT}
        >
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={describedBy("password", errors.password?.[0], PASSWORD_HINT)}
            required
          />
        </FormField>
        <FormField
          id="confirmPassword"
          label="Confirm password"
          error={errors.confirmPassword?.[0]}
        >
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            autoComplete="new-password"
            aria-invalid={errors.confirmPassword ? true : undefined}
            aria-describedby={describedBy("confirmPassword", errors.confirmPassword?.[0])}
            required
          />
        </FormField>
        <SubmitButton className="w-full" pending={pending} pendingText="Creating account…">
          Create account
        </SubmitButton>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
