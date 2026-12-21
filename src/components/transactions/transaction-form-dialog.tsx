"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { showBudgetAlertToast } from "@/components/budgets/budget-alert-toast";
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
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { Textarea } from "@/components/ui/textarea";
import {
  clearFieldError,
  fieldNameFromEvent,
  initialFormState,
  validationErrorState,
  type FormState,
} from "@/lib/form-state";
import { centsToDecimalString, currencySymbol } from "@/lib/money";
import {
  transactionInputSchema,
  type TransactionField,
  type TransactionTypeValue,
} from "@/lib/validations/transaction";
import {
  createTransactionAction,
  updateTransactionAction,
} from "@/server/actions/transaction.actions";
import { type TransactionListItem } from "@/types/finance";
import { useTransactionsContext } from "./transactions-context";

const TYPE_OPTIONS = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
] as const;

type TransactionFormDialogProps = {
  /** The transaction to edit; omit to create a new one. */
  transaction?: TransactionListItem;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
};

export function TransactionFormDialog({
  transaction,
  open,
  onOpenChange,
  trigger,
}: TransactionFormDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{transaction ? "Edit transaction" : "Add transaction"}</DialogTitle>
          <DialogDescription>
            {transaction
              ? "Update the details of this transaction."
              : "Record income or an expense. It will appear in your reports immediately."}
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so every opening starts from fresh state. */}
        <TransactionForm transaction={transaction} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** Today's date in the user's time zone, as `YYYY-MM-DD` for a date input. */
function localToday(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function TransactionForm({
  transaction,
  onDone,
}: {
  transaction?: TransactionListItem;
  onDone: () => void;
}) {
  const { categories, currency } = useTransactionsContext();
  const router = useRouter();
  const [type, setType] = useState<TransactionTypeValue>(transaction?.type ?? "EXPENSE");
  const [categoryId, setCategoryId] = useState(transaction?.category.id ?? "");
  const [defaultDate] = useState(() => transaction?.date ?? localToday());
  const [state, setState] = useState<FormState<TransactionField>>(initialFormState);
  const [pending, startTransition] = useTransition();

  const typeCategories = categories.filter((category) => category.type === type);
  const fieldError = (field: TransactionField) => state.fieldErrors?.[field]?.[0];

  function handleTypeChange(next: TransactionTypeValue) {
    setType(next);
    // A category of the other type is no longer valid.
    if (!categories.some((category) => category.id === categoryId && category.type === next)) {
      setCategoryId("");
    }
  }

  function handleFieldChange(event: FormEvent<HTMLFormElement>) {
    const field = fieldNameFromEvent(event);
    if (field) setState((previous) => clearFieldError(previous, field));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    // Validate in the browser first for instant feedback; the server validates again.
    const parsed = transactionInputSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      setState({ ...validationErrorState(parsed.error), message: undefined });
      form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }

    startTransition(async () => {
      const result = transaction
        ? await updateTransactionAction(transaction.id, formData)
        : await createTransactionAction(formData);
      if (result.status === "success") {
        toast.success(result.message);
        if (result.budgetAlert) {
          showBudgetAlertToast(result.budgetAlert, currency, () => router.push("/budgets"));
        }
        onDone();
      } else {
        setState(result);
      }
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit} onChange={handleFieldChange} className="grid gap-4">
      {state.message ? <Alert variant="error">{state.message}</Alert> : null}

      <SegmentedControl
        name="type"
        label="Transaction type"
        options={TYPE_OPTIONS}
        value={type}
        onValueChange={handleTypeChange}
        disabled={pending}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="tx-amount" label="Amount" error={fieldError("amount")}>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
            >
              {currencySymbol(currency)}
            </span>
            <Input
              id="tx-amount"
              name="amount"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              defaultValue={transaction ? centsToDecimalString(transaction.amountCents) : ""}
              aria-invalid={Boolean(fieldError("amount"))}
              aria-describedby={describedBy("tx-amount", fieldError("amount"))}
              className="pl-9 tabular-nums"
              autoFocus={!transaction}
              required
            />
          </div>
        </FormField>

        <FormField id="tx-date" label="Date" error={fieldError("date")}>
          <Input
            id="tx-date"
            name="date"
            type="date"
            defaultValue={defaultDate}
            aria-invalid={Boolean(fieldError("date"))}
            aria-describedby={describedBy("tx-date", fieldError("date"))}
            required
          />
        </FormField>
      </div>

      <FormField
        id="tx-category"
        label="Category"
        error={fieldError("categoryId")}
        description={
          typeCategories.length === 0
            ? `You don't have any ${type === "INCOME" ? "income" : "expense"} categories yet.`
            : undefined
        }
      >
        <Select
          id="tx-category"
          name="categoryId"
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
          aria-invalid={Boolean(fieldError("categoryId"))}
          aria-describedby={describedBy(
            "tx-category",
            fieldError("categoryId"),
            typeCategories.length === 0 ? "none" : undefined,
          )}
          required
        >
          <option value="" disabled>
            Choose a category
          </option>
          {typeCategories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
        {typeCategories.length === 0 ? (
          <Link
            href="/settings#categories"
            className="text-xs font-medium text-primary hover:underline"
          >
            Create a category in Settings
          </Link>
        ) : null}
      </FormField>

      <FormField id="tx-description" label="Description" error={fieldError("description")}>
        <Input
          id="tx-description"
          name="description"
          maxLength={120}
          placeholder={type === "INCOME" ? "e.g. Monthly salary" : "e.g. Weekly groceries"}
          defaultValue={transaction?.description ?? ""}
          aria-invalid={Boolean(fieldError("description"))}
          aria-describedby={describedBy("tx-description", fieldError("description"))}
          required
        />
      </FormField>

      <FormField
        id="tx-notes"
        label="Notes (optional)"
        error={fieldError("notes")}
        description="Anything you want to remember about this transaction."
      >
        <Textarea
          id="tx-notes"
          name="notes"
          rows={2}
          maxLength={500}
          defaultValue={transaction?.notes ?? ""}
          aria-invalid={Boolean(fieldError("notes"))}
          aria-describedby={describedBy(
            "tx-notes",
            fieldError("notes"),
            "Anything you want to remember about this transaction.",
          )}
        />
      </FormField>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <SubmitButton pending={pending} pendingText="Saving…">
          {transaction ? "Save changes" : "Add transaction"}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
