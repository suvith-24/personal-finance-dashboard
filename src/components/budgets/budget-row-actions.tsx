"use client";

import { Ellipsis, ListFilter, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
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
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SubmitButton } from "@/components/ui/submit-button";
import { deleteBudgetAction } from "@/server/actions/budget.actions";
import { type BudgetWithSpending } from "@/types/finance";
import { BudgetFormDialog } from "./budget-form-dialog";

type BudgetRowActionsProps = {
  budget: Pick<BudgetWithSpending, "id" | "category" | "limitCents" | "alertThreshold">;
  currency: string;
  /** The budget's transactions for the month shown. */
  transactionsHref: string;
};

export function BudgetRowActions({ budget, currency, transactionsHref }: BudgetRowActionsProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, startDelete] = useTransition();

  function handleDelete() {
    startDelete(async () => {
      const result = await deleteBudgetAction(budget.id);
      if (result.status === "success") {
        toast.success(result.message);
        setDeleteOpen(false);
      } else {
        toast.error(result.message ?? "We couldn't delete the budget.");
      }
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Actions for the ${budget.category.name} budget`}
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onSelect={() => setEditOpen(true)}>
            <Pencil />
            Edit budget
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={transactionsHref}>
              <ListFilter />
              View transactions
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <BudgetFormDialog
        budget={budget}
        currency={currency}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <AlertDialog open={deleteOpen} onOpenChange={(open) => !deleting && setDeleteOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete the {budget.category.name} budget?</AlertDialogTitle>
            <AlertDialogDescription>
              You’ll stop getting alerts for {budget.category.name}. Its transactions are not
              affected, and you can create a new budget for it at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <SubmitButton
              variant="destructive"
              pending={deleting}
              pendingText="Deleting…"
              onClick={handleDelete}
            >
              Delete budget
            </SubmitButton>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
