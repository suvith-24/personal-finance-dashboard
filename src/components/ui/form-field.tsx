import { type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Label } from "./label";

type FormFieldProps = {
  /** id of the control; used to link label, description and error for screen readers. */
  id: string;
  label: string;
  error?: string;
  description?: string;
  className?: string;
  children: ReactNode;
};

/**
 * Label + control + helper/error text. The control should set
 * `aria-describedby={describedBy(id, error, description)}` and `aria-invalid`.
 */
export function FormField({ id, label, error, description, className, children }: FormFieldProps) {
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {description && !error ? (
        <p id={`${id}-description`} className="text-xs text-muted-foreground">
          {description}
        </p>
      ) : null}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs font-medium text-destructive">
      {message}
    </p>
  );
}

/** Builds the `aria-describedby` value for a control rendered inside `FormField`. */
export function describedBy(id: string, error?: string, description?: string): string | undefined {
  if (error) return `${id}-error`;
  if (description) return `${id}-description`;
  return undefined;
}
