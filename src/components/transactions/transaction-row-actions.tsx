"use client";

import { Ellipsis, Pencil, Trash2 } from "lucide-react";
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
import { formatDisplayDate, parseDateOnly } from "@/lib/dates";
import { formatCurrency } from "@/lib/money";
import { deleteTransactionAction } from "@/server/actions/transaction.actions";
import { type TransactionListItem } from "@/types/finance";
import { TransactionFormDialog } from "./transaction-form-dialog";
import { useTransactionsContext } from "./transactions-context";

export function TransactionRowActions({ transaction }: { transaction: TransactionListItem }) {
  const { currency } = useTransactionsContext();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, startDelete] = useTransition();

  const date = parseDateOnly(transaction.date);

  function handleDelete() {
    startDelete(async () => {
      const result = await deleteTransactionAction(transaction.id);
      if (result.status === "success") {
        toast.success(result.message);
        setDeleteOpen(false);
      } else {
        toast.error(result.message ?? "We couldn't delete the transaction.");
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
            aria-label={`Actions for ${transaction.description}`}
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onSelect={() => setEditOpen(true)}>
            <Pencil />
            Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <TransactionFormDialog transaction={transaction} open={editOpen} onOpenChange={setEditOpen} />

      <AlertDialog open={deleteOpen} onOpenChange={(open) => !deleting && setDeleteOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this transaction?</AlertDialogTitle>
            <AlertDialogDescription>
              “{transaction.description}” ({formatCurrency(transaction.amountCents, currency)}
              {date ? ` on ${formatDisplayDate(date)}` : ""}) will be removed permanently. This
              can’t be undone.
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
              Delete
            </SubmitButton>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
