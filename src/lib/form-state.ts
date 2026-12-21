import { z } from "zod";

/**
 * Serializable state returned by form Server Actions and consumed with
 * `useActionState`. `values` echoes safe user input back so a failed
 * submission doesn't clear the form (passwords are never echoed).
 */
export type FormState<TField extends string = string> = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<TField, string[]>>;
  values?: Partial<Record<TField, string>>;
};

export const initialFormState: FormState<never> = { status: "idle" };

export function validationErrorState<TField extends string>(
  error: z.ZodError,
  values?: Partial<Record<TField, string>>,
): FormState<TField> {
  const { fieldErrors } = z.flattenError(error);
  return {
    status: "error",
    message: "Please correct the highlighted fields.",
    fieldErrors: fieldErrors as Partial<Record<TField, string[]>>,
    values,
  };
}

export function errorState<TField extends string>(
  message: string,
  values?: Partial<Record<TField, string>>,
): FormState<TField> {
  return { status: "error", message, values };
}

/** Reads a text field from FormData, treating missing/file values as an empty string. */
export function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/**
 * Returns `state` without the error for `field`, so a message disappears as
 * soon as the user edits the field it belongs to. Returns the same object when
 * there is nothing to clear, which lets React skip the re-render.
 */
export function clearFieldError<TField extends string>(
  state: FormState<TField>,
  field: string,
): FormState<TField> {
  if (!state.fieldErrors || !(field in state.fieldErrors)) return state;
  const fieldErrors = { ...state.fieldErrors };
  delete fieldErrors[field as TField];
  return { ...state, fieldErrors };
}

/** Name of the form control that fired a (bubbled) change event, if any. */
export function fieldNameFromEvent(event: { target: EventTarget | null }): string | null {
  const target = event.target;
  return target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
    ? target.name || null
    : null;
}
