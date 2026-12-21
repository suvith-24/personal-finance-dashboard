"use client";

import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { FormField, describedBy } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { SUPPORTED_CURRENCIES } from "@/config/currencies";
import {
  clearFieldError,
  fieldNameFromEvent,
  initialFormState,
  validationErrorState,
  type FormState,
} from "@/lib/form-state";
import { profileSchema, type ProfileField } from "@/lib/validations/profile";
import { updateProfileAction } from "@/server/actions/profile.actions";

type ProfileFormProps = {
  user: { name: string; email: string; currency: string };
};

export function ProfileForm({ user }: ProfileFormProps) {
  const [state, setState] = useState<FormState<ProfileField>>(initialFormState);
  const [pending, startTransition] = useTransition();
  const fieldError = (field: ProfileField) => state.fieldErrors?.[field]?.[0];

  function handleFieldChange(event: FormEvent<HTMLFormElement>) {
    const field = fieldNameFromEvent(event);
    if (field) setState((previous) => clearFieldError(previous, field));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = profileSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      setState({ ...validationErrorState(parsed.error), message: undefined });
      return;
    }
    startTransition(async () => {
      const result = await updateProfileAction(formData);
      setState(result.status === "success" ? initialFormState : result);
      if (result.status === "success") toast.success(result.message);
    });
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      onChange={handleFieldChange}
      className="grid max-w-xl gap-4"
    >
      {state.message ? <Alert variant="error">{state.message}</Alert> : null}
      <FormField id="profile-name" label="Name" error={fieldError("name")}>
        <Input
          id="profile-name"
          name="name"
          autoComplete="name"
          defaultValue={user.name}
          maxLength={80}
          aria-invalid={Boolean(fieldError("name"))}
          aria-describedby={describedBy("profile-name", fieldError("name"))}
          required
        />
      </FormField>
      <FormField
        id="profile-email"
        label="Email"
        description="Your email is used to sign in and can't be changed."
      >
        <Input
          id="profile-email"
          type="email"
          value={user.email}
          readOnly
          aria-describedby="profile-email-description"
          className="bg-muted text-muted-foreground"
        />
      </FormField>
      <FormField
        id="profile-currency"
        label="Currency"
        error={fieldError("currency")}
        description="Used to display amounts across the app. Existing amounts are not converted."
      >
        <Select
          id="profile-currency"
          name="currency"
          defaultValue={user.currency}
          aria-invalid={Boolean(fieldError("currency"))}
          aria-describedby={describedBy(
            "profile-currency",
            fieldError("currency"),
            "Used to display amounts across the app.",
          )}
        >
          {SUPPORTED_CURRENCIES.map((currency) => (
            <option key={currency.code} value={currency.code}>
              {currency.code} — {currency.label}
            </option>
          ))}
        </Select>
      </FormField>
      <div>
        <SubmitButton pending={pending} pendingText="Saving…">
          Save profile
        </SubmitButton>
      </div>
    </form>
  );
}
