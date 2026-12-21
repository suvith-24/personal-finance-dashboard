"use server";

import { detectBudgetAlert, type BudgetAlert } from "@/lib/budgets";
import { formText, validationErrorState, type FormState } from "@/lib/form-state";
import {
  transactionInputSchema,
  type TransactionField,
  type TransactionInput,
} from "@/lib/validations/transaction";
import { actionErrorState } from "@/server/action-errors";
import { requireUserId } from "@/server/auth/dal";
import { revalidateApp } from "@/server/revalidate";
import { getBudgetSnapshot } from "@/server/services/budget.service";
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from "@/server/services/transaction.service";

/** Result of saving a transaction, with the budget alert it triggered, if any. */
export type TransactionActionState = FormState<TransactionField> & { budgetAlert?: BudgetAlert };

/**
 * Runs `save` and reports whether it pushed the category's budget for that
 * month past its alert level or its limit. A failed check never fails the save.
 */
async function saveWithBudgetCheck(
  userId: string,
  input: TransactionInput,
  save: () => Promise<unknown>,
): Promise<BudgetAlert | undefined> {
  const snapshot = () =>
    input.type === "EXPENSE" ? getBudgetSnapshot(userId, input.categoryId, input.date) : null;

  const before = await snapshot()?.catch(() => null);
  await save();
  if (!before) return undefined;

  try {
    const after = await snapshot();
    return (after && detectBudgetAlert(before, before.spentCents, after.spentCents)) ?? undefined;
  } catch (error) {
    console.error("Budget check failed after saving a transaction", error);
    return undefined;
  }
}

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

export async function createTransactionAction(formData: FormData): Promise<TransactionActionState> {
  const userId = await requireUserId();
  const values = readTransactionForm(formData);
  const parsed = transactionInputSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  let budgetAlert: BudgetAlert | undefined;
  try {
    budgetAlert = await saveWithBudgetCheck(userId, parsed.data, () =>
      createTransaction(userId, parsed.data),
    );
  } catch (error) {
    return actionErrorState(error, "We couldn't save the transaction. Please try again.", values);
  }

  revalidateApp();
  return { status: "success", message: "Transaction added.", budgetAlert };
}

export async function updateTransactionAction(
  transactionId: string,
  formData: FormData,
): Promise<TransactionActionState> {
  const userId = await requireUserId();
  const values = readTransactionForm(formData);
  const parsed = transactionInputSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  let budgetAlert: BudgetAlert | undefined;
  try {
    budgetAlert = await saveWithBudgetCheck(userId, parsed.data, () =>
      updateTransaction(userId, transactionId, parsed.data),
    );
  } catch (error) {
    return actionErrorState(error, "We couldn't update the transaction. Please try again.", values);
  }

  revalidateApp();
  return { status: "success", message: "Transaction updated.", budgetAlert };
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
