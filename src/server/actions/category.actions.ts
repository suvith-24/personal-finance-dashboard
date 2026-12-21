"use server";

import { formText, validationErrorState, type FormState } from "@/lib/form-state";
import {
  createCategorySchema,
  updateCategorySchema,
  type CategoryField,
} from "@/lib/validations/category";
import { actionErrorState } from "@/server/action-errors";
import { requireUserId } from "@/server/auth/dal";
import { revalidateApp } from "@/server/revalidate";
import { createCategory, deleteCategory, updateCategory } from "@/server/services/category.service";

function readCategoryForm(formData: FormData) {
  return {
    name: formText(formData, "name"),
    type: formText(formData, "type"),
    color: formText(formData, "color"),
    icon: formText(formData, "icon"),
  } satisfies Record<CategoryField, string>;
}

export async function createCategoryAction(formData: FormData): Promise<FormState<CategoryField>> {
  const userId = await requireUserId();
  const values = readCategoryForm(formData);
  const parsed = createCategorySchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  try {
    await createCategory(userId, parsed.data);
  } catch (error) {
    return actionErrorState(error, "We couldn't create the category. Please try again.", values);
  }

  revalidateApp();
  return { status: "success", message: `Category “${parsed.data.name}” created.` };
}

export async function updateCategoryAction(
  categoryId: string,
  formData: FormData,
): Promise<FormState<CategoryField>> {
  const userId = await requireUserId();
  const values = readCategoryForm(formData);
  const parsed = updateCategorySchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  try {
    await updateCategory(userId, categoryId, parsed.data);
  } catch (error) {
    return actionErrorState(error, "We couldn't update the category. Please try again.", values);
  }

  revalidateApp();
  return { status: "success", message: "Category updated." };
}

export async function deleteCategoryAction(
  categoryId: string,
  reassignToId?: string,
): Promise<FormState<"reassignTo">> {
  const userId = await requireUserId();
  let moved: number;
  try {
    ({ movedTransactions: moved } = await deleteCategory(
      userId,
      categoryId,
      reassignToId || undefined,
    ));
  } catch (error) {
    return actionErrorState(error, "We couldn't delete the category. Please try again.");
  }

  revalidateApp();
  return {
    status: "success",
    message:
      moved > 0
        ? `Category deleted. ${moved} ${moved === 1 ? "transaction was" : "transactions were"} moved.`
        : "Category deleted.",
  };
}
