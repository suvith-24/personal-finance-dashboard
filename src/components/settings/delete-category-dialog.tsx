"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FormField, describedBy } from "@/components/ui/form-field";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { deleteCategoryAction } from "@/server/actions/category.actions";
import { type CategoryOption, type CategoryWithUsage } from "@/types/finance";

type DeleteCategoryDialogProps = {
  category: CategoryWithUsage;
  /** Other categories, to move this category's transactions into. */
  categories: CategoryOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function DeleteCategoryDialog({
  category,
  categories,
  open,
  onOpenChange,
}: DeleteCategoryDialogProps) {
  const [reassignTo, setReassignTo] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const targets = categories.filter(
    (candidate) => candidate.type === category.type && candidate.id !== category.id,
  );
  const inUse = category.transactionCount > 0;
  const count = category.transactionCount;

  function handleDelete() {
    if (inUse && !reassignTo) {
      setError("Choose a category to move the transactions to.");
      return;
    }
    startTransition(async () => {
      const result = await deleteCategoryAction(category.id, inUse ? reassignTo : undefined);
      if (result.status === "success") {
        toast.success(result.message);
        onOpenChange(false);
      } else {
        setError(result.fieldErrors?.reassignTo?.[0] ?? result.message);
      }
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{category.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            {inUse
              ? `${count} ${count === 1 ? "transaction uses" : "transactions use"} this category. Choose where to move ${count === 1 ? "it" : "them"} before deleting.`
              : "This category isn't used by any transactions."}
            {category.hasBudget ? " Its budget will be deleted too." : ""} This can’t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {inUse ? (
          targets.length > 0 ? (
            <FormField id="reassign-to" label="Move transactions to" error={error}>
              <Select
                id="reassign-to"
                value={reassignTo}
                onChange={(event) => {
                  setReassignTo(event.target.value);
                  setError(undefined);
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy("reassign-to", error)}
              >
                <option value="" disabled>
                  Choose a category
                </option>
                {targets.map((target) => (
                  <option key={target.id} value={target.id}>
                    {target.name}
                  </option>
                ))}
              </Select>
            </FormField>
          ) : (
            <p className="text-sm text-destructive" role="alert">
              Create another {category.type === "INCOME" ? "income" : "expense"} category first, so
              these transactions have somewhere to go.
            </p>
          )
        ) : error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <SubmitButton
            variant="destructive"
            pending={pending}
            pendingText="Deleting…"
            disabled={inUse && targets.length === 0}
            onClick={handleDelete}
          >
            {inUse ? "Move and delete" : "Delete category"}
          </SubmitButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
