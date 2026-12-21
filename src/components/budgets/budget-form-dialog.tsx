"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { CategoryChip } from "@/components/categories/category-icon";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FormField, describedBy } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { ALERT_THRESHOLDS, DEFAULT_ALERT_THRESHOLD, thresholdAmountCents } from "@/lib/budgets";
import {
  clearFieldError,
  fieldNameFromEvent,
  initialFormState,
  validationErrorState,
  type FormState,
} from "@/lib/form-state";
import {
  centsToDecimalString,
  currencySymbol,
  formatCurrency,
  parseAmountToCents,
} from "@/lib/money";
import { budgetLimitSchema, createBudgetSchema, type BudgetField } from "@/lib/validations/budget";
import { createBudgetAction, updateBudgetAction } from "@/server/actions/budget.actions";
import { type BudgetWithSpending, type CategoryOption } from "@/types/finance";

type BudgetFormDialogProps = {
  /** The budget to edit; omit to create one. */
  budget?: Pick<BudgetWithSpending, "id" | "category" | "limitCents" | "alertThreshold">;
  /** Expense categories that don't have a budget yet (used when creating). */
  availableCategories?: CategoryOption[];
  currency: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
};

export function BudgetFormDialog({
  budget,
  availableCategories = [],
  currency,
  open,
  onOpenChange,
  trigger,
}: BudgetFormDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{budget ? `Edit ${budget.category.name} budget` : "New budget"}</DialogTitle>
          <DialogDescription>
            Set a monthly spending limit for a category and choose when to be alerted.
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so every opening starts from fresh state. */}
        <BudgetForm
          budget={budget}
          availableCategories={availableCategories}
          currency={currency}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function BudgetForm({
  budget,
  availableCategories,
  currency,
  onDone,
}: Omit<BudgetFormDialogProps, "open" | "onOpenChange" | "trigger"> & {
  availableCategories: CategoryOption[];
  onDone: () => void;
}) {
  const [state, setState] = useState<FormState<BudgetField>>(initialFormState);
  const [pending, startTransition] = useTransition();
  const [amount, setAmount] = useState(budget ? centsToDecimalString(budget.limitCents) : "");
  const [threshold, setThreshold] = useState(
    String(budget?.alertThreshold ?? DEFAULT_ALERT_THRESHOLD),
  );

  const noCategories = !budget && availableCategories.length === 0;
  const fieldError = (field: BudgetField) => state.fieldErrors?.[field]?.[0];

  const limitCents = parseAmountToCents(amount);
  const hint =
    limitCents && limitCents > 0
      ? `You'll be alerted once spending reaches ${formatCurrency(
          thresholdAmountCents(limitCents, Number(threshold)),
          currency,
        )}.`
      : "You'll be alerted when spending reaches this share of the limit.";

  function handleFieldChange(event: FormEvent<HTMLFormElement>) {
    const field = fieldNameFromEvent(event);
    if (field) setState((current) => clearFieldError(current, field));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    // Validate in the browser first for instant feedback; the server validates again.
    const schema = budget ? budgetLimitSchema : createBudgetSchema;
    const parsed = schema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      setState({ ...validationErrorState(parsed.error), message: undefined });
      form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }

    startTransition(async () => {
      const result = budget
        ? await updateBudgetAction(budget.id, formData)
        : await createBudgetAction(formData);
      if (result.status === "success") {
        toast.success(result.message);
        onDone();
      } else {
        setState(result);
      }
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit} onChange={handleFieldChange} className="grid gap-4">
      {state.message ? <Alert variant="error">{state.message}</Alert> : null}

      {budget ? (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3">
          <CategoryChip color={budget.category.color} icon={budget.category.icon} />
          <div>
            <p className="text-sm font-medium">{budget.category.name}</p>
            <p className="text-xs text-muted-foreground">Expense category</p>
          </div>
        </div>
      ) : (
        <FormField
          id="budget-category"
          label="Category"
          error={fieldError("categoryId")}
          description={noCategories ? "Every expense category already has a budget." : undefined}
        >
          <Select
            id="budget-category"
            name="categoryId"
            defaultValue=""
            disabled={noCategories}
            aria-invalid={Boolean(fieldError("categoryId"))}
            aria-describedby={describedBy(
              "budget-category",
              fieldError("categoryId"),
              noCategories ? "none" : undefined,
            )}
            required
          >
            <option value="" disabled>
              Choose an expense category
            </option>
            {availableCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          {noCategories ? (
            <Link
              href="/settings#categories"
              className="text-xs font-medium text-primary hover:underline"
            >
              Create a category in Settings
            </Link>
          ) : null}
        </FormField>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="budget-amount" label="Monthly limit" error={fieldError("amount")}>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
            >
              {currencySymbol(currency)}
            </span>
            <Input
              id="budget-amount"
              name="amount"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              aria-invalid={Boolean(fieldError("amount"))}
              aria-describedby={describedBy("budget-amount", fieldError("amount"))}
              className="pl-9 tabular-nums"
              autoFocus={Boolean(budget)}
              required
            />
          </div>
        </FormField>

        <FormField id="budget-threshold" label="Alert me at" error={fieldError("alertThreshold")}>
          <Select
            id="budget-threshold"
            name="alertThreshold"
            value={threshold}
            onChange={(event) => setThreshold(event.target.value)}
            aria-invalid={Boolean(fieldError("alertThreshold"))}
            // The hint below the fields says what the chosen level means in money.
            aria-describedby={describedBy("budget-threshold", fieldError("alertThreshold"), hint)}
          >
            {ALERT_THRESHOLDS.map((value) => (
              <option key={value} value={value}>
                {value}% of the limit
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <p id="budget-threshold-description" className="-mt-2 text-xs text-muted-foreground">
        {hint}
      </p>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <SubmitButton pending={pending} pendingText="Saving…" disabled={noCategories}>
          {budget ? "Save changes" : "Create budget"}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
