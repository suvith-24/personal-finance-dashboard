import "server-only";
import { isAppError } from "@/lib/errors";
import { type FormState } from "@/lib/form-state";

/**
 * Converts an error thrown while handling a form into `FormState`. Domain
 * errors carry safe, user-facing messages (attached to a field when they name
 * one); anything else is logged and replaced with a generic message.
 */
export function actionErrorState<TField extends string>(
  error: unknown,
  fallbackMessage: string,
  values?: Partial<Record<TField, string>>,
): FormState<TField> {
  if (isAppError(error)) {
    if (error.field) {
      return {
        status: "error",
        fieldErrors: { [error.field]: [error.message] } as Partial<Record<TField, string[]>>,
        values,
      };
    }
    return { status: "error", message: error.message, values };
  }
  console.error(fallbackMessage, error);
  return { status: "error", message: fallbackMessage, values };
}
