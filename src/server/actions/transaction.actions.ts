"use server";

import { formText, validationErrorState, type FormState } from "@/lib/form-state";
import { transactionInputSchema, type TransactionField } from "@/lib/validations/transaction";
import { actionErrorState } from "@/server/action-errors";
import { requireUserId } from "@/server/auth/dal";
import { revalidateApp } from "@/server/revalidate";
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from "@/server/services/transaction.service";

function readTransactionForm(formData: FormData) {
  return {
    type: formText(formData, "type"),
    amount: formText(formData, "amount"),
    categoryId: formText(formData, "categoryId"),
    date: formText(formData, "date"),
    description: formText(formData, "description"),
    notes: formText(formData, "notes"),
  } satisfies Record<TransactionField, string>;
}

export async function createTransactionAction(
  formData: FormData,
): Promise<FormState<TransactionField>> {
  const userId = await requireUserId();
  const values = readTransactionForm(formData);
  const parsed = transactionInputSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  try {
    await createTransaction(userId, parsed.data);
  } catch (error) {
    return actionErrorState(error, "We couldn't save the transaction. Please try again.", values);
  }

  revalidateApp();
  return { status: "success", message: "Transaction added." };
}

export async function updateTransactionAction(
  transactionId: string,
  formData: FormData,
): Promise<FormState<TransactionField>> {
  const userId = await requireUserId();
  const values = readTransactionForm(formData);
  const parsed = transactionInputSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  try {
    await updateTransaction(userId, transactionId, parsed.data);
  } catch (error) {
    return actionErrorState(error, "We couldn't update the transaction. Please try again.", values);
  }

  revalidateApp();
  return { status: "success", message: "Transaction updated." };
}

export async function deleteTransactionAction(transactionId: string): Promise<FormState> {
  const userId = await requireUserId();
  try {
    await deleteTransaction(userId, transactionId);
  } catch (error) {
    return actionErrorState(error, "We couldn't delete the transaction. Please try again.");
  }

  revalidateApp();
  return { status: "success", message: "Transaction deleted." };
}
