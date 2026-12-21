"use server";

import { formText, validationErrorState, type FormState } from "@/lib/form-state";
import { budgetLimitSchema, createBudgetSchema, type BudgetField } from "@/lib/validations/budget";
import { actionErrorState } from "@/server/action-errors";
import { requireUserId } from "@/server/auth/dal";
import { revalidateApp } from "@/server/revalidate";
import { createBudget, deleteBudget, updateBudget } from "@/server/services/budget.service";

function readBudgetForm(formData: FormData) {
  return {
    categoryId: formText(formData, "categoryId"),
    amount: formText(formData, "amount"),
    alertThreshold: formText(formData, "alertThreshold"),
  } satisfies Record<BudgetField, string>;
}

export async function createBudgetAction(formData: FormData): Promise<FormState<BudgetField>> {
  const userId = await requireUserId();
  const values = readBudgetForm(formData);
  const parsed = createBudgetSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  let categoryName: string;
  try {
    ({ categoryName } = await createBudget(userId, parsed.data));
  } catch (error) {
    return actionErrorState(error, "We couldn't create the budget. Please try again.", values);
  }

  revalidateApp();
  return { status: "success", message: `Budget for ${categoryName} created.` };
}

export async function updateBudgetAction(
  budgetId: string,
  formData: FormData,
): Promise<FormState<BudgetField>> {
  const userId = await requireUserId();
  const values = readBudgetForm(formData);
  const parsed = budgetLimitSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  try {
    await updateBudget(userId, budgetId, parsed.data);
  } catch (error) {
    return actionErrorState(error, "We couldn't update the budget. Please try again.", values);
  }

  revalidateApp();
  return { status: "success", message: "Budget updated." };
}

export async function deleteBudgetAction(budgetId: string): Promise<FormState> {
  const userId = await requireUserId();
  try {
    await deleteBudget(userId, budgetId);
  } catch (error) {
    return actionErrorState(error, "We couldn't delete the budget. Please try again.");
  }

  revalidateApp();
  return { status: "success", message: "Budget deleted." };
}
